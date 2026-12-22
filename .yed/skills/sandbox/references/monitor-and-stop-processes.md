# Monitor and stop processes

Use to keep a running service healthy, or to stop one that is misbehaving.

1. List what is running with `computerProcessList`, and check one with `computerProcessStatus`.
2. Read its recent output with `computerProcessLogs`, looking for errors and repeated failures.
3. For a process that has crashed or hangs, restart it with `computerProcessRestart`, then check its status again.
4. Stop a process with `computerProcessStop` only when it is misbehaving or the owner asks. Tell the owner which process you stopped and why.
5. Report the status clearly: running, restarted, stopped, or failing with the error.

Pitfall: restarting a process that fails every time hides the real fault. If it fails again, report the error rather than restarting in a loop.
