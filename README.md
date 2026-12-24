# Sepehr - personal site
Static site (HTML, CSS, JS). Deployed on Render from render.yaml.
Files: index.html, styles.css, app.js, flag.js, render.yaml, robots.txt, and the monitor folder.

Christmas layer (Santa hat, tree, flying sleigh, click messages):
- Shows by itself from Dec 15 to Jan 6 (the visitor's own date).
- Always visible at /christmas (served by the rewrite rules in render.yaml).
- To change the dates, edit the "season" line in flag.js.

Full Monitor Check (the monitor tester) is the page at /monitor/:
- Files: monitor/index.html, monitor.css, monitor.js, archivo.woff2 (its font).
- It has no server code. Results stay in the visitor's own browser.
