const navbar = document.getElementById('navbar');
const navigation = document.getElementById('nav-links');
const navigationButton = document.getElementById('nav-hamburger');

function setMenuOpen(open) {
  navigationButton.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}

function menuIsOpen() {
  return navigationButton.getAttribute('aria-expanded') === 'true';
}

function initMenu() {
  const compactNavigation = window.matchMedia('(max-width: 900px)');
  navbar.classList.add('nav-enhanced');

  navigationButton.addEventListener('click', () => setMenuOpen(!menuIsOpen()));

  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      setMenuOpen(false);
    }
  });

  document.addEventListener('click', (event) => {
    if (menuIsOpen() && !navbar.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuIsOpen()) {
      setMenuOpen(false);
      navigationButton.focus();
    }
  });

  compactNavigation.addEventListener('change', () => setMenuOpen(false));
}

function initSectionTracking() {
  const linksByTarget = new Map(
    Array.from(navigation.querySelectorAll('a[href^="#"]'), (link) => [link.hash, link])
  );
  const sections = document.querySelectorAll('main > section[id]');
  let currentLink;
  let frameId = 0;

  function update() {
    frameId = 0;
    const readingLine = Math.max(navbar.offsetHeight + 24, window.innerHeight * 0.28);
    let currentSection;

    for (const section of sections) {
      if (section.getBoundingClientRect().top > readingLine) {
        break;
      }
      currentSection = section;
    }

    const nextLink = currentSection && linksByTarget.get('#' + currentSection.id);
    if (nextLink !== currentLink) {
      currentLink?.removeAttribute('aria-current');
      nextLink?.setAttribute('aria-current', 'location');
      currentLink = nextLink;
    }
  }

  function scheduleUpdate() {
    if (!frameId) {
      frameId = requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  update();
}

function initCanvas() {
  const canvas = document.getElementById('bg-canvas');
  const context = canvas.getContext('2d');
  if (!context) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mouse = { x: 0, y: 0, active: false };
  const connectionDistance = 155;
  const mouseRadius = 220;
  let width;
  let height;
  let particles = [];
  let animationId = 0;
  let previousTime = 0;

  function render(elapsed) {
    context.clearRect(0, 0, width, height);

    if (mouse.active) {
      const glow = context.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, mouseRadius);
      glow.addColorStop(0, 'rgba(0, 245, 155, 0.08)');
      glow.addColorStop(1, 'rgba(0, 245, 155, 0)');
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
    }

    particles.forEach((particle, index) => {
      const mouseDx = mouse.x - particle.x;
      const mouseDy = mouse.y - particle.y;
      const mouseDistance = Math.hypot(mouseDx, mouseDy);
      const influence = mouse.active ? Math.max(0, 1 - mouseDistance / mouseRadius) : 0;

      if (influence > 0 && mouseDistance > 1) {
        particle.vx += mouseDx / mouseDistance * influence * 0.06 * elapsed;
        particle.vy += mouseDy / mouseDistance * influence * 0.06 * elapsed;
      }

      const damping = Math.pow(0.985, elapsed);
      particle.vx = particle.driftX + (particle.vx - particle.driftX) * damping;
      particle.vy = particle.driftY + (particle.vy - particle.driftY) * damping;
      const speed = Math.hypot(particle.vx, particle.vy);
      if (speed > 1.5) {
        particle.vx *= 1.5 / speed;
        particle.vy *= 1.5 / speed;
      }

      particle.x = (particle.x + particle.vx * elapsed + width) % width;
      particle.y = (particle.y + particle.vy * elapsed + height) % height;

      for (let next = index + 1; next < particles.length; next++) {
        const other = particles[next];
        const distance = Math.hypot(particle.x - other.x, particle.y - other.y);
        if (distance < connectionDistance) {
          context.beginPath();
          context.moveTo(particle.x, particle.y);
          context.lineTo(other.x, other.y);
          context.strokeStyle = `rgba(36, 213, 248, ${(1 - distance / connectionDistance) * 0.2})`;
          context.lineWidth = 0.7;
          context.stroke();
        }
      }

      if (influence > 0) {
        context.beginPath();
        context.moveTo(particle.x, particle.y);
        context.lineTo(mouse.x, mouse.y);
        context.strokeStyle = `rgba(0, 245, 155, ${influence * 0.35})`;
        context.lineWidth = 0.8;
        context.stroke();
      }

      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius + influence, 0, Math.PI * 2);
      context.fillStyle = `rgba(0, 245, 155, ${particle.opacity + influence * 0.2})`;
      context.fill();
    });
  }

  function animate(time) {
    const elapsed = previousTime ? Math.min((time - previousTime) / (1000 / 60), 2) : 1;
    previousTime = time;
    render(elapsed);
    animationId = requestAnimationFrame(animate);
  }

  function syncAnimation() {
    cancelAnimationFrame(animationId);
    previousTime = 0;
    mouse.active = false;
    render(0);
    if (!reducedMotion.matches && !document.hidden) {
      animationId = requestAnimationFrame(animate);
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const count = Math.min(76, Math.max(24, Math.round(width * height / 18000)));
    particles = Array.from({ length: count }, () => {
      const driftX = (Math.random() - 0.5) * 0.45;
      const driftY = (Math.random() - 0.5) * 0.45;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: driftX,
        vy: driftY,
        driftX,
        driftY,
        radius: Math.random() * 1.2 + 0.8,
        opacity: Math.random() * 0.35 + 0.35
      };
    });
    syncAnimation();
  }

  window.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.active = finePointer.matches && !reducedMotion.matches;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.active = false; });
  window.addEventListener('blur', () => { mouse.active = false; });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncAnimation);
  reducedMotion.addEventListener('change', syncAnimation);
  resize();
}

function initTypingEffect() {
  const text = document.getElementById('typed-text');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const roles = [
    'Cyber Security Researcher',
    'Digital Forensics Researcher',
    'Threat Intelligence Specialist',
    'Founder of Mehfil Games'
  ];
  let roleIndex = 0;
  let characterIndex = roles[0].length;
  let deleting = true;
  let timer;

  function type() {
    const role = roles[roleIndex];
    characterIndex += deleting ? -1 : 1;
    text.textContent = role.slice(0, characterIndex);
    let delay = deleting ? 35 : 65;

    if (characterIndex === 0) {
      deleting = false;
      roleIndex = (roleIndex + 1) % roles.length;
      delay = 350;
    } else if (characterIndex === role.length) {
      deleting = true;
      delay = 2400;
    }

    timer = setTimeout(type, delay);
  }

  function syncTyping() {
    clearTimeout(timer);
    if (reducedMotion.matches) {
      roleIndex = 0;
      characterIndex = roles[0].length;
      deleting = true;
      text.textContent = roles[0];
    } else if (!document.hidden) {
      timer = setTimeout(type, 2400);
    }
  }

  reducedMotion.addEventListener('change', syncTyping);
  document.addEventListener('visibilitychange', syncTyping);
  syncTyping();
}

function initProjectGlow() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
      card.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
    }, { passive: true });
  });
}

initMenu();
initSectionTracking();
initCanvas();
initTypingEffect();
initProjectGlow();
