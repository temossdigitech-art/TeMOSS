// TeMOSS Digitech — shared page behavior.
// Runs on every page. Cursor, loader, reveal observer, active nav, canvas fit helper.

const isCoarse = window.matchMedia('(pointer: coarse)').matches;

// --- Cursor (desktop only) ---
if (!isCoarse) {
  const ring = document.createElement('div');
  ring.className = 'cursor-ring';
  const dot = document.createElement('div');
  dot.className = 'cursor-dot';
  document.body.append(ring, dot);

  // Immediately visible — don't wait for a mouseenter event.
  ring.style.opacity = '1';
  dot.style.opacity = '1';

  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const ringPos = { x: mouse.x, y: mouse.y };
  const dotPos = { x: mouse.x, y: mouse.y };

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('mouseleave', () => {
    ring.style.opacity = '0';
    dot.style.opacity = '0';
  });
  window.addEventListener('mouseenter', () => {
    ring.style.opacity = '1';
    dot.style.opacity = '1';
  });

  // Grow ring over interactive elements.
  const hoverables = 'a, button, .card, .panel, .work-card, .tilt, [data-cursor-hover]';
  document.querySelectorAll(hoverables).forEach((el) => {
    el.addEventListener('mouseenter', () => ring.classList.add('is-hover'));
    el.addEventListener('mouseleave', () => ring.classList.remove('is-hover'));
  });

  const tick = () => {
    // Dot follows tightly; ring lags for a soft trailing feel.
    dotPos.x += (mouse.x - dotPos.x) * 0.55;
    dotPos.y += (mouse.y - dotPos.y) * 0.55;
    ringPos.x += (mouse.x - ringPos.x) * 0.18;
    ringPos.y += (mouse.y - ringPos.y) * 0.18;
    dot.style.transform = `translate(${dotPos.x}px, ${dotPos.y}px) translate(-50%, -50%)`;
    ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px) translate(-50%, -50%)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// --- Ambient particle field (fills the empty feel, premium subtle movement) ---
function initParticleField() {
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d');
  let w, h, particles;
  const COUNT = 70;

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
  }

  function initParticles() {
    particles = [];
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        r: 1 + Math.random() * 1.5,
        o: 0.2 + Math.random() * 0.35,
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      // Wrap around edges
      if (p.x < -20) p.x = w + 20;
      if (p.x > w + 20) p.x = -20;
      if (p.y < -20) p.y = h + 20;
      if (p.y > h + 20) p.y = -20;

      // Draw particle
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 241, 234, ${p.o})`;
      ctx.fill();

      // Draw connections to nearby particles
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x;
        const dy = p.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 130) {
          const alpha = (1 - dist / 130) * 0.15;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(245, 241, 234, ${alpha})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(draw);
  }

  resize();
  initParticles();
  window.addEventListener('resize', () => { resize(); initParticles(); });
  requestAnimationFrame(draw);
}
initParticleField();

// --- Loader ---
// Page HTML is expected to include: <div class="loader" id="loader"><img class="loader-logo" src="logo/Black and White Minimalist Monogram Personal Logo.png" alt="TeMOSS Digitech" /></div>
// We let CSS reveal it (logo fade-in via .loader.is-in), then on window.load we add .loader--out and remove from DOM.
const loader = document.getElementById('loader');
if (loader) {
  // Pre-load the image so the logo reveal doesn't pop.
  const logo = loader.querySelector('img');
  if (logo && !logo.complete) {
    logo.addEventListener('load', () => loader.classList.add('is-in'), { once: true });
  } else if (logo) {
    loader.classList.add('is-in');
  }

  const dismiss = () => {
    loader.classList.add('loader--out');
    setTimeout(() => loader.remove(), 800);
  };
  if (document.readyState === 'complete') {
    // small hold so the logo reveal is visible
    setTimeout(dismiss, 900);
  } else {
    window.addEventListener('load', () => setTimeout(dismiss, 900), { once: true });
  }
}

// --- Reveal on scroll ---
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  }
}, { threshold: 0.16, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

// --- Active nav link ---
const path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
document.querySelectorAll('.nav a, nav a').forEach((a) => {
  const href = (a.getAttribute('href') || '').toLowerCase();
  if (href === path || (path === '' && href === 'index.html')) {
    a.classList.add('is-active');
  }
});

// --- Canvas fit helper, used by scene-*.js ---
// Resizes a WebGL canvas to its container's pixel size and updates camera aspect.
export function fitCanvasToContainer(canvas, camera) {
  const parent = canvas.parentElement;
  if (!parent) return;
  const w = parent.clientWidth;
  const h = parent.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  if (camera && camera.isPerspectiveCamera) {
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
}
