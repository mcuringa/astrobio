import { Router } from 'express';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

interface Planet {
  planet_id: number;
  tag_id: string | number;
  [key: string]: unknown;
}

function tagValue(tag: string | number): bigint | null {
  if (typeof tag === 'number') return Number.isSafeInteger(tag) && tag > 0 ? BigInt(tag) : null;
  return /^(?:[\da-f]{2})+$/i.test(tag) && BigInt(`0x${tag}`) > 0n ? BigInt(`0x${tag}`) : null;
}

export function planetsRouter(dataFile: string): Router {
  const router = Router();
  const readPlanets = (): Planet[] => JSON.parse(readFileSync(dataFile, 'utf8'));

  router.get('/', (_req, res) => {
    res.json(readPlanets());
  });

  router.patch('/:planet_id', (req, res) => {
    const planetId = Number(req.params.planet_id);
    const tagId = req.body?.tag_id;
    if (!/^\d+$/.test(req.params.planet_id) || !Number.isSafeInteger(planetId)) {
      res.status(400).json({ error: 'planet_id must be a nonnegative safe integer' });
      return;
    }
    const isHexTag = typeof tagId === 'string' && /^(?:[\da-f]{2})+$/i.test(tagId);
    if (!isHexTag && (!Number.isSafeInteger(tagId) || tagId < 0)) {
      res.status(400).json({ error: 'tag_id must be a hex byte string or nonnegative safe integer' });
      return;
    }

    const planets = readPlanets();
    const planet = planets.find(item => item.planet_id === planetId);
    if (!planet) {
      res.status(404).json({ error: 'Planet not found' });
      return;
    }

    const value = tagValue(tagId);
    const owner = value === null ? undefined : planets.find(item => item.planet_id !== planetId && tagValue(item.tag_id) === value);
    if (owner) {
      res.status(409).json({ error: `Tag already belongs to ${owner.planet_name}. Scan a different card.` });
      return;
    }

    planet.tag_id = isHexTag ? tagId.toUpperCase() : tagId;
    // Replace atomically so an interrupted write cannot truncate the data file.
    const temporaryFile = `${dataFile}.tmp`;
    writeFileSync(temporaryFile, JSON.stringify(planets, null, 2) + '\n');
    renameSync(temporaryFile, dataFile);
    res.json(planet);
  });

  router.use((error: Error, _req: import('express').Request, res: import('express').Response, _next: import('express').NextFunction) => {
    console.error('Planet data error:', error);
    res.status(500).json({ error: 'Unable to read or save planet data' });
  });
  return router;
}
