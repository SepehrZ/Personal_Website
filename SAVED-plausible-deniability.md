# Saved for later: Plausible Deniability

Taken off the website on 2026-12-25 until the game is finished. This file is a note only: build.sh never puts it online.

## To put it back
1. Open index.html and find the "Innovative Game" card in the Projects section.
2. Paste the code below right after that card's closing </div>.
3. When the game is online, add the link line too, just before the card's last </div>. Change GAME-ADDRESS to the real address.

## The card
```html
      <div class="card wide rv">
        <h3 class="pix">Plausible Deniability</h3>
        <p class="kind">// Multiplayer browser game</p>
        <p>You're one of nine ministers in a cabinet trying to survive ten rounds of crises, but everyone has a secret agenda, so betrayal is part of the game. Cold-war terminal look.</p>
        <div class="tags"><span class="chip">JavaScript</span><span class="chip">Node.js</span><span class="chip">WebSockets</span></div>
      </div>
```

## The link line
```html
        <div class="links"><a href="https://GAME-ADDRESS" target="_blank" rel="noopener noreferrer">Play it <b title="Opens in a new tab">&#8599;</b></a></div>
```
