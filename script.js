const root = document.documentElement;
const cursor = document.querySelector('.cursor');
const dot = document.querySelector('.cursor-dot');
const layers = [...document.querySelectorAll('.layer')];
const magnetics = [...document.querySelectorAll('.magnetic')];
const tilts = [...document.querySelectorAll('.tilt')];

let mouse = { x: innerWidth / 2, y: innerHeight / 2 };
let cursorPos = { x: mouse.x, y: mouse.y };

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

window.addEventListener('pointermove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  root.style.setProperty('--mx', `${mouse.x}px`);
  root.style.setProperty('--my', `${mouse.y}px`);

  const x = (mouse.x / innerWidth - 0.5) * 2;
  const y = (mouse.y / innerHeight - 0.5) * 2;

  layers.forEach((layer) => {
    const speed = Number(layer.dataset.speed || 0.25);
    layer.style.transform = `translate3d(${x * speed * 38}px, ${y * speed * 30}px, 0) rotateX(${-y * speed * 3}deg) rotateY(${x * speed * 4}deg)`;
    layer.style.filter = `blur(${Math.abs(speed) * Math.abs(x * y) * 1.4}px)`;
  });
});

function animateCursor() {
  cursorPos.x = lerp(cursorPos.x, mouse.x, 0.18);
  cursorPos.y = lerp(cursorPos.y, mouse.y, 0.18);
  if (cursor && dot) {
    cursor.style.transform = `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`;
    dot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
  }
  requestAnimationFrame(animateCursor);
}
animateCursor();

magnetics.forEach((item) => {
  item.addEventListener('pointerenter', () => cursor?.classList.add('is-active'));
  item.addEventListener('pointerleave', () => {
    cursor?.classList.remove('is-active');
    item.style.transform = '';
  });
  item.addEventListener('pointermove', (event) => {
    const rect = item.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    item.style.transform = `translate(${x * 0.28}px, ${y * 0.28}px)`;
  });
});

tilts.forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateX(${-y * 10}deg) rotateY(${x * 12}deg) translateY(-8px)`;
  });
  card.addEventListener('pointerleave', () => {
    card.style.transform = '';
  });
});

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('is-visible');
  });
}, { threshold: 0.18 });

document.querySelectorAll('[data-reveal]').forEach((element, index) => {
  element.style.transitionDelay = `${Math.min(index * 80, 480)}ms`;
  revealObserver.observe(element);
});

window.addEventListener('scroll', () => {
  const scrollY = window.scrollY;
  document.querySelector('.hero-type').style.transform = `translateY(${scrollY * 0.12}px) scale(${Math.max(0.86, 1 - scrollY * 0.00018)})`;
});
