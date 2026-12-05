// Intro Split Curtain: "Selamat Datang di Nara" lalu belah dua masuk ke halaman
(function initIntroReveal() {
  const overlay = document.getElementById('intro-overlay');
  const left = document.getElementById('intro-left');
  const right = document.getElementById('intro-right');
  const text = document.getElementById('intro-text');
  if (!overlay || !left || !right || !text) return;

  setTimeout(() => {
    text.classList.add('opacity-0', 'scale-95');

    setTimeout(() => {
      overlay.classList.add('pointer-events-none');
      left.classList.add('-translate-x-full');
      right.classList.add('translate-x-full');

      setTimeout(() => {
        overlay.style.display = 'none';
      }, 1050);
    }, 300);
  }, 900);
})();
