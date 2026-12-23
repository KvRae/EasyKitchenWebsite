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
    const ease = 1 - Math.exp(-Math.min(50, Math.max(0, now - last)) / 90);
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
      const lines = scene.querySelectorAll('.beats > div');
      const drops = [...scene.querySelectorAll('.drop')].map((element) => ({
        element,
        picture: element.firstElementChild,
        name: element.lastElementChild,
        x: +element.style.getPropertyValue('--x'),
        y: +element.style.getPropertyValue('--y'),
        turn: parseFloat(element.style.getPropertyValue('--a'))
      }));
      const plate = scene.querySelector('.plate');
      const steam = scene.querySelector('.steam');
      const pots = scene.querySelectorAll('.pot');
      const flames = scene.querySelector('.flames');
      const sauce = scene.querySelector('.sauce');
      const steps = [...scene.querySelectorAll('.steps li')];
      const specks = [...scene.querySelectorAll('.splash i')];
      const start = (index) => .12 + index * .1;
      const land = (index) => start(index) + .14;
      let landed;
      const burst = () => specks.forEach((speck, index) => {
        const side = (index - 2.5) * 34;
        speck.animate([
          { transform: 'none', opacity: 1, easing: 'ease-out' },
          { transform: `translate(${side * .7}px, ${-50 - index % 3 * 18}px)`, opacity: 1, easing: 'ease-in' },
          { transform: `translate(${side * 1.3}px, 10px) scale(.4)`, opacity: 0 }
        ], { duration: 620 });
      });
      const line = (element, shown, away) => {
        element.style.opacity = shown;
        element.style.transform = `translateY(${away * 40}px)`;
      };
      scenes.push({
        target: through(scene),
        draw: (p) => {
          const second = part(p, .12, .17);
          const third = part(p, .77, .83);
          line(lines[0], 1 - part(p, .07, .12), -part(p, .07, .12));
          line(lines[1], second * (1 - part(p, .71, .77)), 1 - second - part(p, .71, .77));
          line(lines[2], third, 1 - third);
          let splash = 0;
          drops.forEach(({ element, picture, name, x, y, turn }, index) => {
            const t = part(p, start(index), land(index));
            const hop = 10 * 4 * t * (1 - t);
            element.style.transform = `translate(calc(${x * (1 - t)} * var(--side)), calc(${(y * (1 - t) - hop) / 35} * var(--lift)))`;
            element.style.opacity = 1 - part(t, .94, 1);
            picture.style.transform = `rotate(${turn + t * 300}deg) scale(${1 - t * .35})`;
            name.style.opacity = 1 - part(t, .45, .7);
            splash = Math.max(splash, Math.sin(part(p, land(index) - .02, land(index) + .04) * Math.PI));
          });
          const count = drops.filter((drop, index) => p >= land(index)).length;
          if (landed !== undefined && count > landed) burst();
          landed = count;
          const cooking = part(p, .14, .2) * (1 - part(p, .74, .78));
          flames.style.opacity = cooking;
          sauce.style.opacity = part(p, land(0), land(3));
          const step = p < start(0) ? 0 : p >= .82 ? 7 : p >= .68 ? 6 : Math.min(5, 1 + Math.floor((p - start(0)) / .1 + 1e-6));
          steps.forEach((element, index) => element.classList.toggle('on', index === step));
          scene.classList.toggle('served', p >= .88);
          const out = part(p, .75, .92);
          const spring = 1 - (1 - out) ** 3;
          const squash = `translateY(${spring * 5}%) scale(${1 + splash * .05}, ${1 - splash * .06})`;
          pots.forEach((pot) => { pot.style.transform = squash; });
          plate.style.opacity = part(out, 0, .12);
          plate.style.transform = `translateY(${-spring * 62}%) rotate(${(1 - spring) * -120}deg) scale(${.35 + spring * .75})`;
          steam.style.opacity = part(p, .56, .64) * (1 - part(p, .74, .79));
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

    // Scrolling turns the globe from country to country, and each dish pops up from its pin.
    // Without room for it (or without the map) the recipes stay a row to swipe.
    const recipes = document.querySelector('.recipes');
    if (recipes && window.world) {
      const strip = recipes.querySelector('.strip');
      const cards = [...strip.children];
      const canvas = recipes.querySelector('.globe');
      const pen = canvas.getContext('2d');
      const roomy = matchMedia('(min-height: 480px)');
      const rad = Math.PI / 180;
      const vector = (lon, lat) => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)];
      const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      // The point a share t of the way from a to b, over the surface
      const between = (a, b, t) => {
        const whole = angle(a, b);
        if (whole < 1e-4) return a;
        const from = Math.sin((1 - t) * whole) / Math.sin(whole);
        const to = Math.sin(t * whole) / Math.sin(whole);
        return a.map((value, index) => value * from + b[index] * to);
      };
      const outline = (steps) => {
        const points = [];
        let [lon, lat] = [0, 0];
        for (let i = 0; i < steps.length; i += 2) {
          const [oldLon, oldLat] = [lon, lat];
          lon += steps[i] / 10;
          lat += steps[i + 1] / 10;
          // Long edges get extra points, so they bend with the globe
          const extra = i ? Math.ceil(Math.max(Math.abs(lon - oldLon), Math.abs(lat - oldLat)) / 4) : 1;
          for (let n = 1; n <= extra; n++) points.push(vector(oldLon + (lon - oldLon) * n / extra, oldLat + (lat - oldLat) * n / extra));
        }
        return points;
      };
      // One passport stamp for each country
      const visits = cards.map((card) => card.dataset.place);
      const stamps = [...new Set(visits)].map((name, i) => {
        const stamp = document.createElement('li');
        const label = document.createElement('small');
        label.textContent = `Stop ${i + 1}`;
        stamp.append(name, label);
        stamp.style.setProperty('--tilt', `${[-12, 9, -5, 14, 6, -9][i % 6]}deg`);
        return stamp;
      });
      const album = recipes.querySelector('.stamps');
      album.append(...stamps);
      let single = false;

      const land = world.land.map(outline);
      const stops = cards.map((card) => {
        const { at: [lon, lat], shape } = world.places[card.dataset.place];
        // The view looks a little north of the pin, which leaves room for the dish above it
        return { at: vector(lon, lat), view: [lon, Math.min(60, lat + 16)], shape: shape.map(outline) };
      });
      const grid = [];
      for (let lon = -180; lon < 180; lon += 30) grid.push(Array.from({ length: 33 }, (_, i) => vector(lon, i * 5 - 80)));
      for (let lat = -60; lat <= 60; lat += 30) grid.push(Array.from({ length: 73 }, (_, i) => vector(i * 5, lat)));

      let width = 0;
      let height = 0;
      let entered = 0;
      let turn;
      const globeSize = () => Math.min(width * .46, height * .44);
      const draw = (p) => {
        if (!width) return;
        const place = p * (stops.length - 1);
        const index = Math.min(stops.length - 2, Math.floor(place));
        const rest = place - index;
        const raw = part(rest, .28, .82);
        const fly = raw * raw * (3 - 2 * raw);
        const [from, to] = [stops[index], stops[index + 1]];
        const far = angle(from.at, to.at) / Math.PI;
        const centre = between(vector(...from.view), vector(...to.view), fly);
        const lat = Math.asin(centre[1]);
        const lon = Math.atan2(centre[0], centre[2]) - (1 - entered) * 2.4;
        turn = [Math.sin(lon), Math.cos(lon), Math.sin(lat), Math.cos(lat)];
        const radius = globeSize() * (.72 + entered * .28) * (1 - Math.sin(fly * Math.PI) * far * .3);
        const [x0, y0] = [width / 2, height * .53];
        const project = ([x, y, z]) => {
          const side = x * turn[1] - z * turn[0];
          const depth = x * turn[0] + z * turn[1];
          return [side, y * turn[3] - depth * turn[2], y * turn[2] + depth * turn[3]];
        };
        const spot = (point, lift = 1) => {
          const [x, y, z] = project(point);
          return [x0 + x * radius * lift, y0 - y * radius * lift, z > 0 || Math.hypot(x, y) * lift > 1];
        };
        // Points behind the globe slide to its edge, and the path follows the edge between them
        const fill = (rings, colour) => {
          pen.beginPath();
          rings.forEach((ring) => {
            const seen = ring.map(project);
            if (!seen.some((point) => point[2] > 0)) return;
            let edge;
            seen.forEach(([x, y, z], i) => {
              if (z > 0) {
                pen[i ? 'lineTo' : 'moveTo'](x0 + x * radius, y0 - y * radius);
                edge = undefined;
                return;
              }
              const now = Math.atan2(-y, x);
              if (edge === undefined) {
                pen[i ? 'lineTo' : 'moveTo'](x0 + Math.cos(now) * radius, y0 + Math.sin(now) * radius);
              } else {
                const gap = Math.atan2(Math.sin(now - edge), Math.cos(now - edge));
                pen.arc(x0, y0, radius, edge, edge + gap, gap < 0);
              }
              edge = now;
            });
            pen.closePath();
          });
          pen.fillStyle = pen.strokeStyle = colour;
          pen.lineWidth = 1;
          pen.lineJoin = 'round';
          pen.fill();
          pen.stroke();
        };
        const trace = (points, lift) => {
          pen.beginPath();
          let open = false;
          points.forEach((point, i) => {
            const [x, y, shown] = spot(point, lift?.(i));
            if (shown) pen[open ? 'lineTo' : 'moveTo'](x, y);
            open = shown;
          });
          pen.stroke();
        };

        pen.clearRect(0, 0, width, height);
        // The sun rises on the left, passes behind the globe and sets on the right
        const day = Math.PI * (.84 - p * .68);
        const sunSize = radius * .17;
        const sunX = x0 + Math.cos(day) * Math.min(radius * 1.2, width / 2 - sunSize * 1.1);
        const sunY = y0 - Math.sin(day) * radius * .92;
        pen.save();
        pen.translate(sunX, sunY);
        pen.fillStyle = '#ffc861';
        pen.rotate(p * 9);
        for (let ray = 0; ray < 10; ray++) {
          pen.rotate(Math.PI / 5);
          pen.beginPath();
          pen.moveTo(sunSize * 1.12, -sunSize * .16);
          pen.lineTo(sunSize * 1.42, 0);
          pen.lineTo(sunSize * 1.12, sunSize * .16);
          pen.fill();
        }
        pen.rotate(-p * 9);
        pen.beginPath();
        pen.arc(0, 0, sunSize, 0, Math.PI * 2);
        pen.fillStyle = '#f9b444';
        pen.fill();
        pen.fillStyle = pen.strokeStyle = '#2b1c15';
        [-1, 1].forEach((side) => {
          pen.beginPath();
          pen.arc(side * sunSize * .36, -sunSize * .1, sunSize * .09, 0, Math.PI * 2);
          pen.fill();
        });
        pen.beginPath();
        pen.arc(0, sunSize * .08, sunSize * .26, .35, Math.PI - .35);
        pen.lineWidth = Math.max(1.5, sunSize * .07);
        pen.lineCap = 'round';
        pen.stroke();
        pen.restore();

        const glow = pen.createRadialGradient(x0, y0, radius * .96, x0, y0, radius * 1.06);
        glow.addColorStop(0, 'rgba(255, 253, 249, .95)');
        glow.addColorStop(1, 'rgba(255, 253, 249, 0)');
        pen.fillStyle = glow;
        pen.fillRect(0, 0, width, height);
        const sea = pen.createRadialGradient(x0 - radius * .4, y0 - radius * .45, radius * .1, x0, y0, radius);
        sea.addColorStop(0, '#d3f0f1');
        sea.addColorStop(1, '#86c8d2');
        pen.beginPath();
        pen.arc(x0, y0, radius, 0, Math.PI * 2);
        pen.fillStyle = sea;
        pen.fill();
        pen.save();
        pen.clip();
        pen.strokeStyle = 'rgba(255, 255, 255, .28)';
        pen.lineWidth = 1;
        grid.forEach((line) => trace(line));
        fill(land, '#8cbb78');
        const here = rest < .28 ? 1 : 1 - part(rest, .28, .45);
        [[from, here], [to, part(rest, .65, .82)]].forEach(([stop, strength]) => {
          pen.globalAlpha = strength;
          if (strength) fill(stop.shape, '#e4572e');
        });
        pen.globalAlpha = 1;
        const shade = pen.createRadialGradient(x0 - radius * .14, y0 - radius * .16, radius * .7, x0, y0, radius * 1.02);
        shade.addColorStop(0, 'rgba(43, 28, 21, 0)');
        shade.addColorStop(1, 'rgba(43, 28, 21, .26)');
        pen.fillStyle = shade;
        pen.fillRect(x0 - radius, y0 - radius, radius * 2, radius * 2);
        pen.restore();

        // The trip so far, then the flight in progress
        const route = (a, b, share) => Array.from({ length: 41 }, (_, i) => between(a.at, b.at, i / 40 * share));
        pen.lineCap = 'round';
        pen.lineWidth = 2;
        pen.strokeStyle = 'rgba(255, 253, 249, .75)';
        pen.setLineDash([1, 7]);
        for (let i = 0; i < index; i++) trace(route(stops[i], stops[i + 1], 1));
        const height3d = (t) => 1 + Math.sin(t * Math.PI) * Math.min(.22, far * .7);
        if (fly) {
          pen.setLineDash([2, 9]);
          pen.lineWidth = 3.5;
          pen.strokeStyle = '#fffdf9';
          trace(route(from, to, fly), fly < 1 ? (i) => height3d(i / 40 * fly) : undefined);
        }
        pen.setLineDash([]);
        stops.forEach((stop, i) => {
          const [x, y, shown] = spot(stop.at);
          if (!shown) return;
          pen.beginPath();
          pen.arc(x, y, i <= index ? 5 : 3.5, 0, Math.PI * 2);
          pen.fillStyle = i <= index ? '#b93c1a' : '#fffdf9';
          pen.strokeStyle = i <= index ? '#fffdf9' : '#b93c1a';
          pen.lineWidth = 2;
          pen.fill();
          pen.stroke();
        });
        if (fly > .01 && fly < .99) {
          const [x, y, shown] = spot(between(from.at, to.at, fly), height3d(fly));
          const [nextX, nextY] = spot(between(from.at, to.at, fly + .01), height3d(fly + .01));
          if (shown) {
            pen.save();
            pen.translate(x, y);
            pen.rotate(Math.atan2(nextY - y, nextX - x));
            const size = Math.max(11, radius * .06) * Math.min(1, Math.sin(fly * Math.PI) * 3);
            pen.beginPath();
            [[1.3, 0], [-1, -.95], [-.5, 0], [-1, .95]].forEach(([a, b]) => pen.lineTo(a * size, b * size));
            pen.closePath();
            pen.fillStyle = '#cf4620';
            pen.strokeStyle = '#fffdf9';
            pen.lineWidth = 2.5;
            pen.stroke();
            pen.fill();
            pen.restore();
          }
        }

        const active = entered < .85 ? -1 : rest < .3 ? index : rest > .76 ? index + 1 : -1;
        cards.forEach((card, i) => {
          card.classList.toggle('on', i === active);
          if (i !== index && i !== index + 1) return;
          const [x, y] = spot(stops[i].at);
          card.style.translate = `calc(${x}px - 50%) calc(${y - 4}px - 100%)`;
        });
        const reached = entered < .85 ? -1 : [...new Set(visits)].indexOf(visits[rest > .76 ? index + 1 : index]);
        stamps.forEach((stamp, i) => stamp.classList.toggle('in', single ? i === reached : i <= reached));
        recipes.style.setProperty('--p', p);
      };

      let progress = 0;
      const pinned = () => recipes.classList.contains('pinned');
      const measure = () => {
        recipes.classList.toggle('pinned', roomy.matches);
        recipes.style.setProperty('--stops', cards.length - 1);
        if (roomy.matches) {
          strip.removeAttribute('tabindex');
          strip.scrollLeft = 0;
          // Beside the globe there is room for all the stamps; on a phone only the latest shows, below it
          single = innerWidth < 1000;
          const tall = innerHeight >= 700;
          recipes.style.setProperty('--below', single && tall ? '128px' : '20px');
          album.hidden = single && !tall;
          width = canvas.clientWidth;
          height = canvas.clientHeight;
          const sharp = Math.min(2, devicePixelRatio || 1);
          canvas.width = width * sharp;
          canvas.height = height * sharp;
          pen.setTransform(sharp, 0, 0, sharp, 0, 0);
          const middle = canvas.offsetTop + height / 2;
          const side = innerWidth / 2 - globeSize() * 1.36;
          const columns = side > 270 ? 2 : 1;
          const rows = Math.ceil(stamps.length / 2 / columns);
          const step = Math.min(170, height / rows);
          const size = single ? 104 : Math.min(128, side * .9 / columns, step * .95);
          album.style.setProperty('--size', `${size}px`);
          stamps.forEach((stamp, i) => {
            const n = Math.floor(i / 2);
            const column = n % columns;
            const x = Math.min(size * 1.12, side / columns) * (column + .5) + Math.max(14, (side - size * 1.12 * columns) / 2);
            const y = middle + (Math.floor(n / columns) - (rows - 1) / 2) * step + (columns > 1 ? (column - .5) * step * .4 : 0);
            stamp.style.left = `${single ? innerWidth / 2 : i % 2 ? innerWidth - x : x}px`;
            stamp.style.top = `${single ? innerHeight - 74 : y}px`;
          });
          strip.style.setProperty('--card', `${Math.min(230, width * .42, height * .36)}px`);
        } else {
          strip.tabIndex = 0;
          width = 0;
          cards.forEach((card) => { card.style.translate = ''; });
        }
        scenes.forEach((each) => { each.now = undefined; });
        wake();
      };
      scenes.push(
        {
          target: () => pinned() ? clamp(1 - recipes.getBoundingClientRect().top / innerHeight) : 0,
          draw: (value) => { entered = value; draw(progress); }
        },
        { target: through(recipes), draw: (value) => { progress = value; draw(value); } }
      );
      let [oldWidth, oldHeight] = [innerWidth, innerHeight];
      addEventListener('resize', () => {
        // Phones resize when the address bar hides; that alone changes nothing here
        if (innerWidth === oldWidth && Math.abs(innerHeight - oldHeight) < 130) return;
        [oldWidth, oldHeight] = [innerWidth, innerHeight];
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
        element.textContent = `${Math.round(total * (1 - (1 - t) ** 4)).toLocaleString('en')}+`;
        if (t < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    });

    addEventListener('scroll', wake, { passive: true });
    wake();
  }

  // A pinch of herbs and spices falls where the mouse clicks.
  if (moving) {
    const spices = ['#55884a', '#e4572e', '#7aa86c', '#f2a541', '#55884a', '#b93c1a', '#f2a541', '#7aa86c'];
    addEventListener('pointerdown', (event) => {
      const onPage = event.clientX < document.documentElement.clientWidth;
      if (event.pointerType !== 'mouse' || event.button !== 0 || !onPage) return;
      spices.forEach((colour, i) => {
        const bit = document.createElement('i');
        bit.className = i % 2 ? 'pinch' : 'pinch herb';
        bit.setAttribute('aria-hidden', 'true');
        bit.style.cssText = `left:${event.clientX}px;top:${event.clientY}px;--c:${colour}`;
        document.body.append(bit);
        const angle = (i + Math.random()) / spices.length * Math.PI * 2;
        const far = 20 + Math.random() * 22;
        const x = Math.cos(angle) * far;
        const y = Math.sin(angle) * far - 12;
        const turn = Math.random() * 360;
        bit.animate([
          { transform: 'scale(.3)', opacity: 1, easing: 'cubic-bezier(.1, .7, .4, 1)' },
          { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
          { transform: `translate(${x * 1.2}px, ${y + 46}px) rotate(${turn * 2}deg) scale(.6)`, opacity: 0 }
        ], { duration: 650 + Math.random() * 250 }).onfinish = () => bit.remove();
      });
    });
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
