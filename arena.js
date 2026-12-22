// Decoration only. The scan adapter and pointer input always target the same seven columns.
const Boardwalk = (() => {
    const times = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
    const sun = [
        ['#20204c','#923e75','#ff9671'], ['#0a3561','#047598','#77e8ee'], ['#070e29','#1d3054','#435494'],
        ['#082f3b','#177067','#96d7a0'], ['#422363','#ca436e','#ffb258'], ['#392171','#9352b0','#ffa7cd'],
        ['#0b1a46','#24529b','#60b7ed']
    ];
    function city() {
        const wheel = times(12,i=>`<g transform="rotate(${i*30})">
          <path d="M0 0V-129L65 -112 M0 -78L40 -67" stroke="#302450" stroke-width="5" fill="none"/>
          <path d="M0 -88V-126" stroke="#ffab86" stroke-width="3" stroke-dasharray="3 6"/>
          <g transform="translate(0 -129) rotate(${-i*30})">
            <path d="M-12 2Q0 -19 12 2L9 16H-9Z" fill="#24224d"/><rect x="-7" y="1" width="14" height="8" rx="2" fill="#ffcf8b"/>
          </g></g>`);
        const huts = times(25,i=>{
            const h = i%5===2?73:24+Math.abs(Math.sin(i*15))*42;
            return `<g transform="translate(${i*69} ${620-h})">
                <rect width="67" height="${h}" fill="#201d43"/>
                <path d="M-3 0L33 -23 70 0Z" fill="#28204d"/>
                <path d="M-3 0L33 -23 70 0" fill="none" stroke="#ff906f" stroke-dasharray="4 4" stroke-width="3"/>
                <path d="M7 14H60" stroke="#ffca85" stroke-width="10" stroke-dasharray="10 4"/></g>`;
        });
        const lights = times(41,i=>{
            const x = i*40,y = 2+104*Math.abs(Math.sin(i*Math.PI/20));
            return `<g transform="translate(${x} ${y})"><rect x="-4" y="0" width="8" height="9" fill="#1c1837"/>
                <circle cy="14" r="17" fill="url(#bulb)"/><circle cy="14" r="5" fill="#fff9cd"/></g>`;
        });
        const water = times(145,i=>`<rect x="${(i*137)%1600}" y="${640+(i*719)%142}" width="${10+(i*13)%80}" height="3" rx="1" fill="${i%3?'#ffb06c':'#e995dc'}" opacity="${.14+.35*(i%5)/5}"/>`);
        const stars = times(85,i=>`<circle cx="${(i*317)%1600}" cy="${(i*223)%415}" r="${.8+(i%5)*.32}" fill="#ffdfc4" opacity=".67"/>`);
        document.getElementById('arena').innerHTML = `
        <svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="none">
          <defs>
           <linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".51" stop-color="var(--dusk)"/><stop offset=".92" stop-color="var(--sunset)"/></linearGradient>
           <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#774479"/><stop offset="1" stop-color="#17234f"/></linearGradient>
           <linearGradient id="dock" x2="0" y2="1"><stop stop-color="#ad5854"/><stop offset=".58" stop-color="#5b2b41"/><stop offset="1" stop-color="#341d34"/></linearGradient>
           <radialGradient id="bulb"><stop stop-color="#ffce8f"/><stop offset="1" stop-color="#ff9453" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="1600" height="630" fill="url(#sky)"/>${stars}
          <circle cx="1300" cy="480" r="277" fill="url(#bulb)"/><circle cx="1300" cy="480" r="100" fill="#ffe4a3"/>
          <path d="M1110 457H1600 M1170 511H1600 M0 382H420 M0 414H235" stroke="var(--sunset)" stroke-width="10" opacity=".6"/>
          <path d="M0 551L256 398 491 517 753 428 973 533 1122 464 1375 552 1600 373V634H0Z" fill="#5b3569" opacity=".6"/>
          <path d="M0 574Q110 428 235 488T500 532T799 560T1130 530T1600 450V636H0Z" fill="#332557"/>
          <g transform="translate(212 419)"><path d="M-80 190L0 0 80 190" stroke="#292247" stroke-width="15" fill="none"/>${wheel}<circle r="15" fill="#ffae72" stroke="#28204a" stroke-width="6"/></g>
          <g transform="translate(1320 530)">
            <path d="M0 0L29 -177H60L90 0Z" fill="#282043"/>
            <path d="M14 -80L66 -112 70 -87 11 -50ZM21 -130L57 -151 62 -133 20 -107Z" fill="#ff9777"/>
            <path d="M16 -170H72V-185H16ZM27 -211H62L44 -226Z" fill="#1b1934"/><rect x="30" y="-209" width="29" height="22" fill="#ffe7a8"/>
          </g>
          ${huts}<rect y="614" width="1600" height="25" fill="#14162f"/>
          <rect y="638" width="1600" height="200" fill="url(#sea)"/>${water}
          <path d="M0 765H1600V900H0Z" fill="url(#dock)"/>
          <g transform="translate(0 0)">${times(28,i=>`<path d="M${i*60} 765L${i*113-710} 910" stroke="#361f36" stroke-width="3"/>`)}</g>
          <path d="M0 2Q400 221 800 2Q1200 221 1600 2" stroke="#1c1837" stroke-width="4" fill="none"/>
          ${lights}
        </svg>`;
    }
    function setTheme(index) {
        const colors = sun[index] || sun[0];
        ['sky','dusk','sunset'].forEach((key,i)=>document.body.style.setProperty('--'+key,colors[i]));
    }
    // This decorative position never touches state.board or the selectable columns.
    function displayRack() {
        const rows = ['.......','....x..','..oxo..','.oxox..','xoxox.o','oxxooxo'];
        return `<div class="display-rack" aria-hidden="true">
            <div class="connect-four-board">${rows.map(row=>Array.from(row,ch=>`<div class="cell">${ch==='.'?'':`<div class="piece" data-player="${ch==='x'?1:2}"></div>`}</div>`).join('')).join('')}</div>
            <span class="flying-token piece" data-player="2"></span>
        </div>`;
    }
    function celebrate(host) {
        const sparks = document.createElement('div');
        sparks.className = 'sparks';
        sparks.setAttribute('aria-hidden','true');
        sparks.innerHTML = times(32,i=>`<i style="--a:${i*47}deg;--l:${10+i%7*3}vmin;--delay:${i%6*53}ms;--spark:${['#f75357','#ffe06c','#66ffde','#fff'][i%4]}"></i>`);
        host.appendChild(sparks);
        sparks.addEventListener('animationend', e=>{if(e.target===sparks) sparks.remove()});
    }
    return {city, setTheme, displayRack, celebrate};
})();
