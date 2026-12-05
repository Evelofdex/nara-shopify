// Intro Random Boxes: grid kotak abu-abu acak yang shrink & fade out cepat satu per satu
(function initIntroReveal() {
  const overlay = document.getElementById('intro-overlay');
  const grid = document.getElementById('intro-grid');
  const text = document.getElementById('intro-text');
  if (!overlay || !grid || !text) return;

  const boxColor = '#a3a3a3';
  const cols = window.innerWidth < 768 ? 6 : 10;
  const rows = 6;
  const total = cols * rows;

  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

  const boxes = [];
  for (let i = 0; i < total; i++) {
    const box = document.createElement('div');
    box.style.backgroundColor = boxColor;
    box.style.transition = 'transform 220ms ease-in, opacity 220ms ease-in';
    grid.appendChild(box);
    boxes.push(box);
  }

  // Acak urutan box yang menghilang
  for (let i = boxes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }

  const staggerMs = 8;
  setTimeout(() => {
    text.classList.add('opacity-0', 'scale-95');
    overlay.classList.add('pointer-events-none');

    boxes.forEach((box, idx) => {
      setTimeout(() => {
        box.style.transform = 'scale(0)';
        box.style.opacity = '0';
      }, idx * staggerMs);
    });

    setTimeout(() => {
      overlay.style.display = 'none';
    }, total * staggerMs + 250);
  }, 500);
})();
