# Turn raw data into a formatted report

Use when the owner has data in a file and wants a clean report from it.

1. Get the data into the sandbox with `sandboxWriteFile`, or read it with `sandboxReadFile` if it is already there.
2. Write a short script, such as `/workspace/report.py`, that reads the data and computes the figures. Do the arithmetic in the script, or use the calculator tool, not in your head.
3. Run it with `sandboxRun`: `python3 /workspace/report.py`. Read the output and check the totals against the source.
4. Write the report with the document tools when the owner wants a PDF, Word or Excel file, and share it with `sandboxFileLink` if it is a file in the sandbox.
5. Say what the figures are based on, and any row that could not be read.

Pitfall: a script that silently skips bad rows gives a wrong report. Count the rows read and the rows used, and say if they differ.
