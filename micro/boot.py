print("[micro] running boot.py")

import supervisor
supervisor.runtime.autoreload = False
print("boot.py: autoreload =", supervisor.runtime.autoreload)
