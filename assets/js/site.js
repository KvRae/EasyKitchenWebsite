// Menu, scroll-driven motion and the cook mode demo. No libraries.
(() => {
  const top = document.querySelector('.top');
  const onScroll = () => top.classList.toggle('stuck', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = document.querySelector('.burger');
  const menu = document.querySelector('.menu');
  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', (event) => event.target.closest('a') && setMenu(false));
  addEventListener('keydown', (event) => event.key === 'Escape' && setMenu(false));

  const rising = document.querySelectorAll('.rise');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    rising.forEach((element) => observer.observe(element));
  } else {
    rising.forEach((element) => element.classList.add('in'));
  }

  // Scroll-driven motion. Each scene has a target from 0 to 1 and eases towards it,
  // so the steps of a mouse wheel turn into smooth movement.
  const moving = document.documentElement.classList.contains('motion');
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const part = (value, from, to) => clamp((value - from) / (to - from));
  const scenes = [];
  let frame = 0;
  let last = 0;
  const run = (now) => {
    const ease = 1 - Math.exp(-Math.min(50, now - last) / 90);
    last = now;
    let busy = false;
    scenes.forEach((scene) => {
      const target = scene.target();
      const first = scene.now === undefined;
      if (!first && scene.now === target) return;
      scene.now = first || Math.abs(target - scene.now) < .0004 ? target : scene.now + (target - scene.now) * ease;
      scene.draw(scene.now);
      if (scene.now !== target) busy = true;
    });
    frame = busy ? requestAnimationFrame(run) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
  // How far a tall section has scrolled past its pinned content
  const through = (section) => () => {
    const box = section.getBoundingClientRect();
    return clamp(-box.top / Math.max(1, box.height - innerHeight));
  };

  if (moving) {
    scenes.push({
      target: () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)),
      draw: (value) => top.style.setProperty('--read', value)
    });

    const stage = document.querySelector('.stage');
    if (stage) {
      const pointer = { x: 0, y: 0 };
      if (matchMedia('(pointer: fine)').matches) {
        document.querySelector('.hero').addEventListener('pointermove', (event) => {
          pointer.x = event.clientX / innerWidth * 2 - 1;
          pointer.y = event.clientY / innerHeight * 2 - 1;
          wake();
        });
      }
      scenes.push(
        { target: () => pointer.x, draw: (value) => stage.style.setProperty('--mx', value) },
        { target: () => pointer.y, draw: (value) => stage.style.setProperty('--my', value) },
        { target: () => clamp(scrollY / innerHeight), draw: (value) => stage.style.setProperty('--out', value) }
      );
    }

    const scene = document.querySelector('.scene');
    if (scene) {
      const lines = scene.querySelectorAll('h2 span');
      const drops = [...scene.querySelectorAll('.drop')].map((element) => ({
        element,
        x: +element.style.getPropertyValue('--x'),
        y: +element.style.getPropertyValue('--y'),
        turn: parseFloat(element.style.getPropertyValue('--a'))
      }));
      const plate = scene.querySelector('.plate');
      const steam = scene.querySelector('.steam');
      const pots = scene.querySelectorAll('.pot');
      const line = (element, shown, away) => {
        element.style.opacity = shown;
        element.style.transform = `translateY(${away * 40}px)`;
      };
      scenes.push({
        target: through(scene),
        draw: (p) => {
          const second = part(p, .3, .38);
          const third = part(p, .7, .78);
          line(lines[0], 1 - part(p, .24, .32), -part(p, .24, .32));
          line(lines[1], second * (1 - part(p, .64, .72)), 1 - second - part(p, .64, .72));
          line(lines[2], third, 1 - third);
          let splash = 0;
          drops.forEach(({ element, x, y, turn }, index) => {
            const t = part(p, .08 + index * .09, .26 + index * .09);
            const hop = 22 * 4 * t * (1 - t);
            element.style.transform = `translate(calc(${x * (1 - t)} * min(1vw, 13px)), calc(${y * (1 - t) - hop} * .8vh)) rotate(${turn + t * 300}deg) scale(${1 - t * .35})`;
            element.style.opacity = 1 - part(t, .94, 1);
            splash = Math.max(splash, Math.sin(part(p, .24 + index * .09, .3 + index * .09) * Math.PI));
          });
          const out = part(p, .68, .9);
          const spring = 1 - (1 - out) ** 3;
          const squash = `translateY(${spring * 22}%) scale(${1 + splash * .05}, ${1 - splash * .06})`;
          pots.forEach((pot) => { pot.style.transform = squash; });
          plate.style.opacity = part(out, 0, .12);
          plate.style.transform = `translateY(${-spring * 62}%) rotate(${(1 - spring) * -120}deg) scale(${.35 + spring * .75})`;
          steam.style.opacity = part(p, .5, .58) * (1 - part(p, .68, .74));
        }
      });
    }

    const banner = document.querySelector('.get');
    if (banner) {
      const holder = banner.parentElement;
      scenes.push({
        target: () => clamp((innerHeight - holder.getBoundingClientRect().top) / (innerHeight * .75)),
        draw: (value) => banner.style.setProperty('--grow', value)
      });
    }

    // Vertical scrolling moves the recipes sideways. Touch screens keep the row they can swipe.
    const recipes = document.querySelector('.recipes');
    if (recipes) {
      const strip = recipes.querySelector('.strip');
      const cards = [...strip.children];
      const roomy = matchMedia('(min-width: 901px) and (min-height: 480px) and (not (pointer: coarse))');
      let distance = 0;
      const tour = {
        target: through(recipes),
        draw: (p) => {
          if (!distance) return;
          strip.style.transform = `translateX(${-p * distance}px)`;
          recipes.style.setProperty('--p', p);
          cards.forEach((card) => {
            const middle = card.offsetLeft + card.offsetWidth / 2 - p * distance;
            const offset = Math.max(-1, Math.min(1, middle / innerWidth * 2 - 1));
            card.firstElementChild.style.transform = `translateX(${offset * -9}%)`;
          });
        }
      };
      const measure = () => {
        recipes.classList.toggle('pinned', roomy.matches);
        distance = roomy.matches ? Math.max(0, strip.offsetWidth - document.documentElement.clientWidth) : 0;
        recipes.style.height = distance ? `${innerHeight + distance}px` : '';
        if (roomy.matches) {
          strip.removeAttribute('tabindex');
          strip.scrollLeft = 0;
        } else {
          strip.tabIndex = 0;
          strip.style.transform = '';
          cards.forEach((card) => { card.firstElementChild.style.transform = ''; });
        }
        scenes.forEach((each) => { each.now = undefined; });
        wake();
      };
      scenes.push(tour);
      let width = innerWidth;
      addEventListener('resize', () => {
        // Phones resize when the address bar hides; only the width matters there
        if (!roomy.matches && innerWidth === width && !distance) return;
        width = innerWidth;
        measure();
      });
      measure();
      // The page just became taller, so go to the linked section again
      if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }

    document.querySelectorAll('[data-count]').forEach((element) => {
      const total = +element.dataset.count;
      const begin = performance.now() + 700;
      const count = (now) => {
        const t = clamp((now - begin) / 1400);
        element.textContent = `${Math.round(total * (1 - (1 - t) ** 4))}+`;
        if (t < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    });

    addEventListener('scroll', wake, { passive: true });
    wake();
  }

  const cook = document.querySelector('.cook');
  if (!cook) return;
  const steps = [
    ['Slice the onion and soften it in olive oil over a medium heat until golden.', 5],
    ['Add the peppers, tomatoes and spices. Let everything simmer until thick.', 15],
    ['Make small wells in the sauce and crack an egg into each one.', 0],
    ['Cover and cook until the whites are set, then serve with warm bread.', 8]
  ];
  const [step, bar, text, timer, back, next] =
    ['.step', '.bar i', '.text', '.timer', '.back', '.next'].map((name) => cook.querySelector(name));
  let index = 0;
  let ticking;

  const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const show = () => {
    clearInterval(ticking);
    ticking = undefined;
    const [words, minutes] = steps[index];
    step.textContent = `Step ${index + 1} of ${steps.length}`;
    bar.style.width = `${(index + 1) / steps.length * 100}%`;
    text.textContent = words;
    timer.hidden = !minutes;
    timer.textContent = `Start ${minutes} min timer`;
    back.disabled = index === 0;
    next.textContent = index === steps.length - 1 ? 'Start over' : 'Next';
    if (moving) text.animate([{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  };
  next.addEventListener('click', () => { index = (index + 1) % steps.length; show(); });
  back.addEventListener('click', () => { index--; show(); });
  timer.addEventListener('click', () => {
    if (ticking) return show();
    const end = Date.now() + steps[index][1] * 60000;
    const tick = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      timer.textContent = left ? `${clock(left)} left. Tap to cancel` : 'Done!';
      if (!left) clearInterval(ticking);
    };
    ticking = setInterval(tick, 1000);
    tick();
  });
  show();
})();
