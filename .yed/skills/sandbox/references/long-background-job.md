# Run a long job in the background

Use for work that takes minutes or hours, such as a large build, a data run or a crawl.

1. On the Computer, start the job as a managed process with `computerProcessStart`. Name it so the owner can recognise it.
2. Check on it with `computerProcessStatus` and read its output with `computerProcessLogs`. Do not assume it is still running.
3. If it stops with an error, read the log, fix the cause, and use `computerProcessRestart`. If you cannot fix it, report the error.
4. When the job finishes, say so with the result, and stop the process with `computerProcessStop` if it is still running.
5. Do not start a job and walk away. Tell the owner what is still running and how to check it.

Pitfall: a background job nobody checks keeps running and keeps costing. Stop what is finished.
