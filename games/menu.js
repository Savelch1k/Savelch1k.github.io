(function () {
  'use strict';

  const Carousel = {
    root: null,
    cards: [],
    games: [],
    index: 0,
    onChange: null,
    onSelect: null,

    init(rootEl, games, handlers) {
      this.root = rootEl;
      this.games = games;
      this.onChange = handlers.onChange;
      this.onSelect = handlers.onSelect;
      this.cards = [];
      rootEl.innerHTML = '';

      games.forEach((game, i) => {
        const card = document.createElement('div');
        card.className = 'game-card';
        card.dataset.index = i;
        card.innerHTML = `
          <div class="game-card-plate ${game.cover}">
            <div class="plate-bezel">
              <div class="cover-art"></div>
              <div class="cover-sheen"></div>
              <div class="cover-label">
                <span class="cover-subtitle">${game.subtitle}</span>
                <span class="cover-year">${game.year}</span>
              </div>
              ${game.available ? '' : '<div class="cover-lock">СКОРО</div>'}
            </div>
          </div>
          <div class="game-card-shadow"></div>
        `;
        card.addEventListener('click', () => {
          if (i === this.index) this.select();
          else this.goTo(i);
        });
        rootEl.appendChild(card);
        this.cards.push(card);
      });

      this.layout();
      if (this.onChange) this.onChange(games[0], 0);
    },

    goTo(i) {
      const next = Math.max(0, Math.min(this.games.length - 1, i));
      if (next === this.index) return;
      this.index = next;
      this.layout();
      if (this.onChange) this.onChange(this.games[next], next);
    },
    next() { this.goTo(this.index + 1); },
    prev() { this.goTo(this.index - 1); },
    select() {
      const game = this.games[this.index];
      if (!game.available) {
        const card = this.cards[this.index];
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        return;
      }
      if (this.onSelect) this.onSelect(game);
    },

    layout() {
      this.cards.forEach((card, i) => {
        const offset = i - this.index;
        const abs = Math.abs(offset);
        const clamped = Math.max(-3, Math.min(3, offset));

        if (abs > 3) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          card.style.transform =
            `translate3d(${Math.sign(offset) * 700}px, 0, -500px) rotateY(${Math.sign(offset) * -35}deg)`;
          return;
        }

        card.style.pointerEvents = 'auto';
        const tx = clamped * 190;
        const tz = -abs * 150;
        const ry = -clamped * 26;
        const scale = 1 - abs * 0.05;
        const opacity = abs === 0 ? 1 : Math.max(0.18, 1 - abs * 0.28);
        const brightness = Math.max(0.4, 1 - abs * 0.18);

        card.style.transform =
          `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`;
        card.style.opacity = opacity;
        card.style.zIndex = String(100 - abs);
        card.classList.toggle('is-active', offset === 0);
        card.style.filter = `brightness(${brightness})`;

        const sheen = card.querySelector('.cover-sheen');
        if (sheen) sheen.style.transform = `translateX(${-clamped * 22}px)`;
      });
    }
  };

  window.Carousel = Carousel;
})();