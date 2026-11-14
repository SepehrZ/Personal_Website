# Sepehr's personal site

A plain static site (no framework, no build step, no server code).

Files:
- index.html : the page
- styles.css : all the styling
- app.js     : menu, flicker, glide and highlight behaviour
- flag.js    : one line that marks "JavaScript is on"
- render.yaml: tells Render to publish this folder and add security headers

Host it on Render (free static site):
1. Put these files in a GitHub repository (for example one called "website").
2. In Render choose New > Blueprint, pick that repository, and apply.
3. Render gives you a free address ending in .onrender.com.
