/* Anlage-Vergleich: Kryptowährungen (#krypto).
   Alles aus krypto/liste: Kurse von comdirect.de (US-Dollar, mit dem EZB-Referenzkurs in Euro umgerechnet), Wertpapiere mit Kursen und
   Kennzahlen von hippoverse.finanzfluss.de, Gebühren der Börsen von finanzfluss.de. Kursverläufe der Wertpapiere aus krkurse/ISIN.
   Eine Kurshistorie der Währungen selbst gibt es in den Quellen nicht: Chart, Kennzahlen und alle Veränderungen über den Vortag hinaus
   kommen von einem Wertpapier, das der Währung folgt (in Euro, nach dessen Kosten). Das steht überall dabei.
   Zeigt Kurs und Chart je Währung, vergleicht die drei Kaufwege (Hausbank, Börse, Wertpapier) und rechnet, was nach Kosten und Steuern bleibt. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const eur0 = v => ok(v) ? nf(0).format(Math.round(v)).replace('-', '−') + NB + '€' : '–';
const eur2 = v => ok(v) ? nf(2).format(v).replace('-', '−') + NB + '€' : '–';
const glatt = s => s.replace(',00', '');  // „1,00 €“ → „1 €“
const euro = v => Math.abs(v) < 100 ? eur2(v) : eur0(v);
const stellen = v => v >= 1 ? 2 : v >= .01 ? 4 : 6;
const kurs = (v, whg = '€') => ok(v) ? nf(stellen(v)).format(v) + NB + whg : '–';
const pz = (v, d = 2) => ok(v) ? nf(d).format(v).replace('-', '−') + NB + '%' : '–';
const spz = (v, d = 2) => ok(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(d).format(Math.abs(v)) + NB + '%' : '–';
const rund = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const klasse = v => ok(v) ? (rund(v, 2) > 0 ? 'up' : rund(v, 2) < 0 ? 'down' : '') : '';
const pfeil = v => ok(v) && rund(v, 2) !== 0 ? (v > 0 ? '▲ ' : '▼ ') : '';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const D = () => window.anlage || (window.anlage = {});
const ST = () => window.anlageSteuer;
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null;
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const dmy = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(s || '')); return m ? `${+m[3]}.${+m[2]}.${m[1]}` : ''; };
const ZEIT = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'});
const zeitText = iso => { const t = Date.parse(iso); return isFinite(t) ? ZEIT.format(t) + ' Uhr' : ''; };
const TAG = 864e5;

/* ---------- Währungen ---------- */
// Weiße Formen der Zeichen auf 32 × 32, aus dem Paket cryptocurrency-icons 0.18.1 (CC0 1.0)
const ZEICHEN = {
  btc: '<path d="M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z"/>',
  eth: '<path fill-opacity=".602" d="M16.498 4v8.87l7.497 3.35z"/><path d="M16.498 4L9 16.22l7.498-3.35z"/><path fill-opacity=".602" d="M16.498 21.968v6.027L24 17.616z"/><path d="M16.498 27.995v-6.028L9 17.616z"/><path fill-opacity=".2" d="M16.498 20.573l7.497-4.353-7.497-3.348z"/><path fill-opacity=".602" d="M9 16.22l7.498 4.353v-7.701z"/>',
  sol: '<path d="M9.925 19.687a.59.59 0 01.415-.17h14.366a.29.29 0 01.207.497l-2.838 2.815a.59.59 0 01-.415.171H7.294a.291.291 0 01-.207-.498l2.838-2.815zm0-10.517A.59.59 0 0110.34 9h14.366c.261 0 .392.314.207.498l-2.838 2.815a.59.59 0 01-.415.17H7.294a.291.291 0 01-.207-.497L9.925 9.17zm12.15 5.225a.59.59 0 00-.415-.17H7.294a.291.291 0 00-.207.498l2.838 2.815c.11.109.26.17.415.17h14.366a.291.291 0 00.207-.498l-2.838-2.815z"/>',
  xrp: '<path d="M23.07 8h2.89l-6.015 5.957a5.621 5.621 0 01-7.89 0L6.035 8H8.93l4.57 4.523a3.556 3.556 0 004.996 0L23.07 8zM8.895 24.563H6l6.055-5.993a5.621 5.621 0 017.89 0L26 24.562h-2.895L18.5 20a3.556 3.556 0 00-4.996 0l-4.61 4.563z"/>',
  ada: '<path d="M15.725 6.06c.479-.247 1.064.324.81.795-.149.384-.71.486-.996.193-.303-.28-.204-.836.186-.989zm-5.155.546c.291-.118.66.144.63.457.03.338-.39.588-.687.427-.393-.15-.348-.778.057-.884zm10.558.893c-.455-.054-.527-.758-.09-.9.34-.162.652.143.702.46-.072.27-.302.518-.612.44zm-9.385 1.265c.487-.303 1.181.148 1.106.705-.025.561-.783.887-1.211.507-.414-.298-.351-.982.105-1.212zm7.43.322c.217-.55 1.097-.568 1.344-.032.245.417-.056.934-.491 1.076-.577.106-1.124-.508-.853-1.044zm-4.069 1.013c-.005-.474.433-.826.89-.859.304.06.634.187.764.488.243.416.027.987-.41 1.178-.2.11-.438.069-.656.056-.333-.16-.614-.477-.588-.863zm-7.666.69c.445-.27 1.045.22.876.696-.092.411-.654.578-.975.316-.343-.246-.289-.837.1-1.013zm16.462-.002c.377-.288 1 .043.954.511.026.427-.513.75-.887.53-.412-.183-.455-.807-.067-1.04zm-6.64.851c.622-.22 1.362.043 1.716.59.468.667.22 1.683-.507 2.066-.752.453-1.851.07-2.13-.758-.315-.74.145-1.666.92-1.898zm-3.653.073c.69-.32 1.619-.052 1.952.642.392.676.089 1.617-.612 1.966-.702.393-1.693.095-2.032-.63-.381-.702-.043-1.655.692-1.978zM9.95 12.94c.053-.437.472-.722.895-.752a.98.98 0 01.87.857c-.03.45-.383.888-.867.886-.533.045-1-.477-.898-.991zm10.802-.656c.547-.313 1.306.142 1.282.76.037.655-.803 1.116-1.347.732-.566-.32-.522-1.22.065-1.492zm-8.63 2.307c.638-.173 1.37.123 1.683.701.343.582.203 1.39-.33 1.818-.685.626-1.946.374-2.31-.48-.419-.783.09-1.833.956-2.04zm6.927-.003c.621-.175 1.351.06 1.685.617.442.637.231 1.588-.426 1.998-.69.477-1.756.227-2.136-.519-.46-.771.003-1.861.877-2.096zm-11.04.726c.552-.205 1.164.394.94.933-.136.49-.839.672-1.202.31-.425-.34-.268-1.095.262-1.243zm14.969.782a.836.836 0 01.788-.874c.378.06.746.36.716.765.035.535-.62.898-1.084.647-.217-.109-.328-.328-.42-.538zM5.294 15.58c.332-.143.743.14.667.503-.018.411-.635.57-.861.226-.2-.239-.08-.606.194-.73zm20.949-.009c.234-.163.61-.046.702.223.157.294-.131.696-.467.647-.472.042-.624-.665-.235-.87zm-12.317 1.973c.874-.223 1.814.494 1.82 1.38.056.895-.87 1.688-1.764 1.482-.692-.11-1.235-.766-1.212-1.453-.002-.658.502-1.27 1.156-1.409zm3.462-.001c.887-.244 1.855.486 1.841 1.392.047.878-.85 1.645-1.726 1.47-.825-.104-1.433-.995-1.203-1.783.116-.524.562-.95 1.088-1.08zm-6.676.545c.614-.103 1.19.57.941 1.144-.182.612-1.086.777-1.486.278-.468-.48-.118-1.356.545-1.422zm10.154.027c.548-.226 1.22.24 1.178.825.022.643-.808 1.087-1.343.711-.607-.337-.496-1.33.165-1.536zm2.838 2.8c-.214-.393.175-.914.62-.841.22-.004.375.167.516.311.029.233.078.511-.119.69-.267.333-.872.238-1.017-.16zm-16.268-.732c.415-.271 1.012.134.918.61-.05.423-.59.664-.945.424-.382-.217-.368-.836.027-1.034zm8.193.883c.543-.235 1.235.23 1.183.818.04.65-.815 1.1-1.346.71-.59-.335-.491-1.321.163-1.528zm-3.794.871c.462-.239 1.082.174 1.04.684.014.418-.4.774-.82.712-.347-.007-.573-.314-.685-.605.006-.317.139-.67.465-.79zm7.686.008c.476-.29 1.152.126 1.107.67.012.57-.752.934-1.195.56-.428-.293-.376-.997.088-1.23zm1.337 3.25c-.212-.314.037-.693.38-.765.277.055.57.26.511.574-.04.427-.674.557-.891.192zm-10.611-.273c.084-.25.288-.497.587-.432.435.03.564.676.183.875-.342.227-.74-.084-.77-.443zm5.12.287c.083-.37.568-.549.888-.353.212.09.274.322.328.52a8.822 8.822 0 00-.08.31c-.131.152-.3.305-.518.3-.405.047-.771-.404-.619-.777z"/>',
  ltc: '<path fill-rule="evenodd" d="M10.427 19.214L9 19.768l.688-2.759 1.444-.58L13.213 8h5.129l-1.519 6.196 1.41-.571-.68 2.75-1.427.571-.848 3.483H23L22.127 24H9.252z"/>',
  link: '<path d="M16 6l-1.799 1.055L9.3 9.945 7.5 11v10l1.799 1.055 4.947 2.89L16.045 26l1.799-1.055 4.857-2.89L24.5 21V11l-1.799-1.055-4.902-2.89L16 6zm-4.902 12.89v-5.78L16 10.22l4.902 2.89v5.78L16 21.78l-4.902-2.89z"/>',
  dot: '<path d="M16.272 6.625c-3.707 0-6.736 3.012-6.736 6.736 0 .749.124 1.48.356 2.192a.95.95 0 001.194.589.95.95 0 00.588-1.194 4.745 4.745 0 01-.267-1.73c.071-2.512 2.103-4.58 4.616-4.704a4.86 4.86 0 015.115 4.847 4.862 4.862 0 01-4.58 4.848s-.945.053-1.408.125c-.232.035-.41.071-.535.089-.054.018-.107-.036-.09-.09l.161-.783.873-4.028a.934.934 0 00-.712-1.105.934.934 0 00-1.105.713s-2.103 9.802-2.121 9.909a.934.934 0 00.713 1.105.934.934 0 001.105-.713c.017-.107.303-1.408.303-1.408a2.367 2.367 0 011.996-1.854 21.43 21.43 0 011.051-.089 6.744 6.744 0 006.22-6.719c0-3.724-3.03-6.736-6.737-6.736zm.481 15.505a1.122 1.122 0 00-1.336.873c-.125.606.25 1.212.873 1.337a1.122 1.122 0 001.337-.874c.124-.623-.25-1.212-.874-1.336z"/>',
  trx: '<path d="M21.932 9.913L7.5 7.257l7.595 19.112 10.583-12.894-3.746-3.562zm-.232 1.17l2.208 2.099-6.038 1.093 3.83-3.192zm-5.142 2.973l-6.364-5.278 10.402 1.914-4.038 3.364zm-.453.934l-1.038 8.58L9.472 9.487l6.633 5.502zm.96.455l6.687-1.21-7.67 9.343.983-8.133z"/>',
  uni: '<path d="M12.261 5.767c-.285-.044-.297-.05-.163-.07.257-.04.865.015 1.284.114.977.233 1.866.828 2.816 1.885l.252.28.36-.057c1.52-.245 3.067-.05 4.36.547.356.164.917.491.987.576.023.026.064.199.091.383.096.637.048 1.125-.146 1.49-.106.198-.112.26-.041.43a.416.416 0 00.372.236c.322 0 .668-.52.828-1.243l.064-.287.126.143c.692.784 1.235 1.853 1.328 2.613l.025.199-.117-.18c-.2-.31-.4-.522-.658-.693-.464-.307-.955-.411-2.255-.48-1.174-.062-1.839-.162-2.497-.377-1.121-.365-1.686-.852-3.018-2.599-.591-.776-.957-1.205-1.32-1.55-.827-.786-1.639-1.198-2.678-1.36z"/><path d="M22.422 7.5c.03-.52.1-.863.242-1.176.056-.124.109-.226.117-.226a.773.773 0 01-.055.204c-.103.304-.12.72-.049 1.203.09.614.142.702.79 1.365.305.311.659.703.787.872l.233.306-.233-.219c-.285-.267-.941-.79-1.086-.864-.097-.05-.112-.049-.172.01-.055.056-.067.138-.074.529-.012.608-.095 1-.296 1.39-.108.21-.125.166-.027-.073.073-.178.08-.256.08-.845 0-1.184-.141-1.468-.966-1.956a9.046 9.046 0 00-.764-.396 2.916 2.916 0 01-.374-.182c.023-.023.827.211 1.15.336.482.185.561.209.62.186.039-.015.058-.129.077-.464zm-9.607 2.025c-.579-.797-.937-2.02-.86-2.934l.024-.283.132.024c.248.045.675.204.875.326.548.333.786.772 1.027 1.898.071.33.164.703.207.83.068.203.328.678.54.987.152.222.05.327-.286.297-.514-.047-1.21-.527-1.659-1.145zm8.905 5.935c-2.707-1.09-3.66-2.036-3.66-3.632 0-.235.008-.427.017-.427.01 0 .115.077.233.172.549.44 1.164.628 2.865.876 1.001.147 1.565.265 2.085.437 1.652.548 2.674 1.66 2.918 3.174.07.44.029 1.265-.086 1.7-.09.344-.367.963-.44.987-.02.006-.04-.071-.046-.178-.028-.568-.315-1.122-.798-1.537-.549-.471-1.286-.847-3.089-1.572zm-1.9.452a4.808 4.808 0 00-.131-.572l-.07-.206.129.144c.177.2.318.454.436.794.091.259.101.336.1.757 0 .414-.011.5-.095.734a2.32 2.32 0 01-.571.908c-.495.504-1.13.782-2.048.898-.16.02-.624.054-1.033.075-1.03.054-1.707.164-2.316.378a.488.488 0 01-.174.042c-.024-.025.39-.272.733-.437.483-.233.963-.36 2.04-.539.532-.089 1.082-.196 1.221-.239 1.318-.404 1.995-1.446 1.778-2.737z"/><path d="M21.06 18.116c-.36-.773-.442-1.52-.245-2.216.021-.074.055-.135.075-.135a.73.73 0 01.189.102c.166.112.498.3 1.383.782 1.105.603 1.735 1.07 2.164 1.602.375.467.607.999.719 1.647.063.367.026 1.25-.068 1.62-.297 1.166-.988 2.082-1.972 2.616a2.53 2.53 0 01-.288.143c-.014 0 .038-.133.117-.297.33-.692.369-1.366.118-2.116-.153-.459-.466-1.02-1.097-1.966-.734-1.1-.914-1.394-1.095-1.782zm-10.167 4.171c1.005-.848 2.254-1.45 3.393-1.635.49-.08 1.308-.048 1.762.068.728.186 1.38.604 1.719 1.101.33.486.473.91.62 1.852.06.372.123.745.142.83.11.488.327.879.595 1.075.425.311 1.158.33 1.878.05a.981.981 0 01.236-.074c.026.026-.336.269-.592.397a2.014 2.014 0 01-.983.238c-.66 0-1.208-.335-1.665-1.02-.09-.135-.292-.538-.45-.897-.482-1.1-.72-1.436-1.28-1.803-.489-.32-1.118-.377-1.591-.145-.622.305-.795 1.1-.35 1.603.177.2.507.373.777.406a.83.83 0 00.939-.83c0-.332-.128-.52-.448-.665-.437-.197-.907.033-.905.444.001.175.077.285.253.365.113.05.115.055.023.036-.401-.084-.495-.567-.172-.888.387-.386 1.188-.216 1.463.31.116.221.129.662.028.928-.225.595-.883.907-1.55.737-.454-.116-.639-.241-1.186-.805-.951-.98-1.32-1.17-2.692-1.384l-.263-.041.3-.253z"/><path fill-rule="evenodd" d="M6.196 3.35l.096.117c3.708 4.54 5.624 6.896 5.746 7.064.2.278.125.527-.219.723-.191.109-.585.219-.781.219-.223 0-.474-.107-.657-.28-.129-.123-.65-.901-1.853-2.768a188.53 188.53 0 00-1.712-2.633c-.049-.046-.048-.045 1.618 2.936 1.046 1.872 1.4 2.533 1.4 2.622 0 .18-.05.274-.272.522-.37.413-.535.877-.655 1.837-.134 1.077-.51 1.837-1.554 3.138-.61.762-.71.902-.865 1.209-.194.386-.247.603-.269 1.091-.023.516.022.85.18 1.343.138.432.282.718.65 1.288.318.493.501.859.501 1.002 0 .114.022.114.515.003 1.179-.266 2.136-.735 2.675-1.309.333-.355.411-.551.414-1.038.001-.318-.01-.385-.096-.568-.14-.298-.395-.546-.957-.93-.737-.504-1.051-.91-1.138-1.467-.072-.457.011-.78.419-1.634.421-.884.526-1.26.597-2.151.045-.576.108-.803.274-.985.172-.19.328-.255.755-.313.696-.095 1.139-.275 1.503-.61.316-.292.448-.573.468-.995l.016-.32-.177-.206c-.254-.296-2.355-2.614-6.304-6.956l-.106-.115-.212.165zM7.91 19.732a.566.566 0 00-.174-.746c-.228-.152-.583-.08-.583.118 0 .06.033.104.108.143.127.065.136.139.037.288-.101.152-.093.286.023.377.186.146.45.065.59-.18zm5.524-7.176c-.327.1-.644.447-.743.81-.06.221-.026.61.064.73.145.194.286.245.666.242.744-.005 1.39-.324 1.466-.723.062-.327-.223-.78-.614-.98-.202-.102-.631-.143-.839-.079zm.87.68c.115-.163.064-.34-.13-.458-.372-.227-.934-.04-.934.312 0 .174.293.365.561.365.18 0 .424-.107.503-.219z"/>',
  algo: '<path d="M10.25 22.916l2.303-3.986 2.301-3.972 2.288-3.986.38-.632.167.632.702 2.624-.786 1.362-2.301 3.972-2.288 3.986h2.75l2.302-3.986 1.193-2.063.562 2.063 1.066 3.986h2.47l-1.066-3.986-1.067-3.972-.28-1.025 1.712-2.961H20.16l-.085-.295-.87-3.256L19.093 7h-2.4l-.056.084-2.246 3.888-2.302 3.986-2.287 3.972L7.5 22.916z"/>',
};
// [Kennung, Name, Einheit, Farbe der Scheibe, weitere Suchwörter, was es ist]
const COINS = [
  ['btc', 'Bitcoin', 'Bitcoin', '#f7931a', '', 'Die erste Kryptowährung, seit 2009. Es kann höchstens 21 Millionen Bitcoin geben.'],
  ['eth', 'Ethereum', 'Ether', '#627eea', '', 'Das Netzwerk Ethereum führt Programme aus, sogenannte Smart Contracts. Die Währung dazu heißt Ether.'],
  ['sol', 'Solana', 'SOL', '#9945ff', '', 'Blockchain für Anwendungen wie Finanzdienste und Spiele, seit 2020. Eine feste Obergrenze gibt es nicht.'],
  ['xrp', 'XRP', 'XRP', '#23292f', 'ripple', 'Gemacht für schnelle und günstige Überweisungen ins Ausland, seit 2012. Höchstens 100 Milliarden Stück.'],
  ['ada', 'Cardano', 'Ada', '#0033ad', '', 'Blockchain für Programme (Smart Contracts), die Währung dazu heißt Ada. Höchstens 45 Milliarden Stück.'],
  ['ltc', 'Litecoin', 'Litecoin', '#345d9d', '', 'Eine der ältesten Kryptowährungen, dem Bitcoin sehr ähnlich. Höchstens 84 Millionen Stück.'],
  ['link', 'Chainlink', 'LINK', '#2a5ada', '', 'Versorgt Programme auf Blockchains mit Daten von außen, zum Beispiel mit Kursen.'],
  ['dot', 'Polkadot', 'DOT', '#e6007a', '', 'Verbindet verschiedene Blockchains miteinander.'],
  ['trx', 'Tron', 'TRX', '#ef0027', '', 'Blockchain für Anwendungen, ausgelegt auf viele Buchungen in kurzer Zeit.'],
  ['uni', 'Uniswap', 'UNI', '#ff007a', '', 'Token der Handelsplattform Uniswap. Sie läuft über Programme auf Ethereum statt über eine klassische Börse.'],
  ['algo', 'Algorand', 'ALGO', '#000', '', 'Eine Blockchain für digitale Anwendungen, seit 2019.'],
];
const spalte = i => Object.fromEntries(COINS.map(c => [c[0], c[i]]));
const NAME = spalte(1), EINHEIT = spalte(2), FARBE = spalte(3), WORTE = spalte(4), WAS = spalte(5);
const hatCoin = c => typeof c === 'string' && Object.hasOwn(NAME, c);
const zeichen = (c, cls) => `<span class="logo krz ${cls}" aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="15.5" fill="${FARBE[c]}"${/^#[0-2]/.test(FARBE[c]) ? ' class="krd"' : ''}/><g fill="#fff">${ZEICHEN[c]}</g></svg></span>`;

/* ---------- Zeiträume und Rechner ---------- */
const PER = [['m1', '1 Monat', '1 M.', 1], ['m6', '6 Monate', '6 M.', 6], ['y1', '1 Jahr', '1 J.', 12], ['y3', '3 Jahre', '3 J.', 36], ['y5', '5 Jahre', '5 J.', 60], ['max', 'Max', 'Max.', 0]];
const MONATE = Object.fromEntries(PER.map(p => [p[0], p[3]]));
const PERSATZ = {m1: 'In einem Monat', m6: 'In 6 Monaten', y1: 'In einem Jahr', y3: 'In 3 Jahren', y5: 'In 5 Jahren', max: 'Seit Beginn der Kursreihe'};
// Haltedauer: [Schlüssel, Text, kurz, Jahre, „nach …“]
const DAUER = [['m6', '6 Monate', '6 M.', .5, '6 Monaten'], ['j1', '1 Jahr und 1 Tag', '1 J.+1 T.', 1 + 1 / 365, '1 Jahr und 1 Tag'], ['j3', '3 Jahre', '3 J.', 3, '3 Jahren']];
const ENTW = [-50, 0, 50, 100];
const SKEY = 'kryptoRechner';

/* ---------- Quellen ---------- */
const Q = {
  tip: ['Finanztip: Bitcoin', 'https://www.finanztip.de/bitcoin/'],
  tipKauf: ['Finanztip: Bitcoin kaufen', 'https://www.finanztip.de/bitcoin/bitcoin-kaufen/'],
  tipSteuer: ['Finanztip: Steuern auf Bitcoin', 'https://www.finanztip.de/bitcoin-steuer/'],
  fluss: ['Finanzfluss: Steuern auf Kryptowährungen', 'https://www.finanzfluss.de/bitcoin-handbuch/steuern/'],
  bafin: ['BaFin: Risiken von Kryptowerten', 'https://www.bafin.de/DE/verbraucherinnen-verbraucher/themen-finanzprodukte/geldanlage/kryptowerte/kryptowerte_node.html'],
  bafin2: ['BaFin: Kryptowerte sind nicht geschützt', 'https://www.bafin.de/SharedDocs/Veroeffentlichungen/DE/Verbrauchermitteilung/weitere/2022/meldung_220822_warnung_krypto.html'],
  vz: ['Verbraucherzentrale: Risiken von Kryptoanlagen', 'https://www.verbraucherzentrale.de/wissen/geld-versicherungen/sparen-und-anlegen/kryptoanlagen-was-sind-die-risiken-97354'],
  vz2: ['Verbraucherzentrale: Bitcoins', 'https://www.verbraucherzentrale.de/wissen/geld-versicherungen/sparen-und-anlegen/bitcoins-einkaufen-mit-virtuellem-geld-11641'],
  test: ['Stiftung Warentest: Krypto-Anbieter', 'https://www.test.de/Kryptowaehrungen-kaufen-Krypto-Broker-im-Vergleich-5926645-0/'],
  reform: ['Winheller: Krypto-Reform ohne Kabinettsbeschluss', 'https://winheller.com/blog/kryptoreform-2026-gescheitert-kein-kabinettsbeschluss/'],
  reform2: ['anwalt.de: Was für Käufe ab Januar 2027 gilt', 'https://www.anwalt.de/rechtstipps/krypto-steuer-kein-kabinettsbeschluss-am-16-dezember-was-das-fuer-kaeufe-ab-januar-2027-bedeutet-294582.html'],
  melden: ['Steuerberater Horak: Meldepflicht ab 2026', 'https://www.steuerberater-horakvb.de/kryptowerte-steuertransparenzgesetz-meldepflicht-ab-2026/'],
  etn: ['Winheller: Krypto-ETNs, steuerfrei oder nicht?', 'https://winheller.com/blog/krypto-etns-steuerfrei-oder-abgeltungsteuer/'],
  etp: ['Bitcoin2Go: Steuern bei Krypto-ETPs', 'https://bitcoin-2go.de/wissen/steuern/etp-steuern'],
  vr: ['VR.de: Kryptowährungen', 'https://www.vr.de/privatkunden/ihre-ziele/geld-anlegen/kryptowaehrung.html'],
  vrDz: ['DZ Bank: Zulassung für den Handel', 'https://www.dzbank.de/content/dzbank/de/home/die-dz-bank/presse/pressemitteilungen/2026/dz-bank-erhaelt-micar-zulassung-fuer-handel-mit-kryptowerten.html'],
  vrPreis: ['CryptoTicker: Preise von meinKrypto', 'https://cryptoticker.io/de/hausbank-krypto-provision-spread/'],
  spk: ['Stiftung Warentest: Krypto bei der Sparkasse', 'https://www.test.de/sparkasse-krypto-bitcoin-deka-sneo-6347325-0/'],
  spkDeka: ['Deka: Krypto für Kunden der Sparkassen', 'https://www.deka.de/deka-gruppe/media-and-research/presseportal/pressearchiv/2026/deka-krypto-angebot-fuer-sparkassen-kundinnen-und-kunden'],
};
const link = (text, url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const quellen = keys => keys.map(k => `<li>${link(...Q[k])}</li>`).join('');

/* ---------- Hausbanken und Börsen ---------- */
// Was die Hausbanken anbieten (Stand 23.12.2026). coins: welche der elf Währungen es dort gibt (Polygon der Sparkassen zeigen wir nicht)
const BANKEN = [
  {id: 'vr', name: 'Volksbanken und Raiffeisenbanken', coins: ['btc', 'eth', 'ltc', 'ada'], logo: cls => D().firma?.({name: 'DZ Bank'}, cls) || '', q: ['vr', 'vrDz', 'vrPreis'],
    zeilen: [['Angebot', '„meinKrypto“ in der VR Banking App, ab 10 €: Bitcoin, Ethereum, Litecoin und Cardano.'],
      ['Kosten', 'Provision und Kursaufschlag legt jede Bank selbst fest, zum Beispiel 0,78 % oder 1,5 % je Auftrag.'],
      ['Gut zu wissen', 'Jede Bank entscheidet selbst, ob sie mitmacht. Nur für alle, die ohne Beratung entscheiden.']]},
  {id: 'spk', name: 'Sparkassen', coins: ['btc', 'eth', 'sol', 'xrp'], logo: cls => D().fondsLogo?.({kvg: 'Deka'}, cls) || '', q: ['spk', 'spkDeka'],
    zeilen: [['Angebot', 'Krypto-Handel der Deka in der Sparkassen-App unter „Anlegen“, ohne Depot: Bitcoin, Ethereum, Solana, XRP und Polygon.'],
      ['Kosten', '0,99 € je Auftrag, dazu ein Kursaufschlag, den die Deka nicht nennt.'],
      ['Gut zu wissen', 'Jede Sparkasse entscheidet selbst, ob sie mitmacht. Übertragen geht nur zu bestimmten zugelassenen Anbietern, nicht direkt in eine eigene Wallet.']]},
];
// Gebührenseiten der Anbieter selbst. Bei Krypto gibt es viele gefälschte Seiten: nur diese geprüften Adressen verlinken
const GEBUEHREN = {
  finst: 'https://help.finst.com/de/category/gebuhren-1rr0r6n/',
  'bitpanda-fusion': 'https://www.bitpanda.com/en/fusion',
  bitvavo: 'https://bitvavo.com/en/fees',
  'kraken-pro': 'https://www.kraken.com/pro/fees',
  bsdex: 'https://support.bsdex.de/hc/de/articles/26263557412765-Wie-hoch-sind-die-Entgelte-bei-der-BSDEX',
  flatex: 'https://www.flatex.de/produkte-handel/produkte/krypto/',
  'trade-republic': 'https://traderepublic.com/de-de/crypto',
  'coinbase-advanced': 'https://help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees',
  bison: 'https://support.bisonapp.com/hc/de/sections/32281149492765-Geb%C3%BChren-Spreads',
  bitpanda: 'https://cdn.bitpanda.com/terms-and-conditions/cost-transparency-crypto-bitpanda-de-latest.pdf',
  coinbase: 'https://help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees',
  revolut: 'https://www.revolut.com/de-DE/legal/crypto-exchange-fees/',
};
const BOERSEN_QUELLE = 'https://www.finanzfluss.de/vergleich/krypto-boersen/';
// Börsen mit einem Logo, das die Seite schon hat; BSDEX und BISON gehören zur Boerse Stuttgart
const FIRMA = {flatex: 'flatexDEGIRO', bsdex: 'Boerse Stuttgart', bison: 'Boerse Stuttgart', coinbase: 'Coinbase', 'coinbase-advanced': 'Coinbase'};
function logoBoerse(a, cls) {
  if (a.id === 'trade-republic' || a.id === 'revolut') return D().tgLogo?.({id: a.id, bank: a.name}, cls) || '';
  return (FIRMA[a.id] && D().firma?.({name: FIRMA[a.id]}, cls)) || D().fondsLogo?.({kvg: a.name.split(' ')[0]}, cls) || '';
}
const logoPapier = (p, cls) => D().fondsLogo?.({kvg: p.marke || p.name.split(' ')[0]}, cls) || '';

const ICH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6"/></svg>';
const IX = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
const IQ = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 6.2a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6 1v.6"/><path d="M8 11.6v.1"/></svg>';
const CHEV = '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------- Zustand ---------- */
const S = {doc: null, da: false, fehler: '', coin: 'btc', per: 'y1', ref: {}, betrag: 1000, dauer: 'j1', entw: 0, wahl: '', offen: new Set(), gebaut: false, kurse: new Map(), db: null, chartNr: 0};
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    if (hatCoin(x.coin)) S.coin = x.coin;
    if (PER.some(p => p[0] === x.per)) S.per = x.per;
    if (ok(x.betrag) && x.betrag > 0 && x.betrag <= 1e8) S.betrag = x.betrag;
    if (DAUER.some(d => d[0] === x.dauer)) S.dauer = x.dauer;
    if (ENTW.includes(x.entw)) S.entw = x.entw;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({coin: S.coin, per: S.per, betrag: S.betrag, dauer: S.dauer, entw: S.entw})); } catch {} };
(window.anlageGeld ||= {}).krbetrag = {max: 1e6, chips: [100, 500, 1e3, 5e3, 1e4]};

const produkte = () => S.doc ? S.doc.produkte : [];
const produkt = isin => produkte().find(p => p.isin === isin) || null;
const boersen = () => S.doc?.anbieter?.liste || [];
// Wertpapier, an dem eine Währung gemessen wird: das mit der längsten Kursreihe (update_krypto.py), sonst irgendeines
const refVon = c => { const r = produkt(S.doc?.coins[c]?.ref); return r && r.coin === c ? r : produkte().find(p => p.coin === c) || null; };
// Im Chart gewählt: eins der Währung oder ein Korb
function refPapier() {
  const w = produkt(S.ref[S.coin]);
  return w && (w.coin === S.coin || w.coin === 'korb') ? w : refVon(S.coin);
}

/* ---------- Aufbau ---------- */
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
function bauen() {
  const el = $('kr-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  const fglz = ([v, t, k]) => `<span class="fgl">${esc(t)}</span><span class="fgk" aria-hidden="true">${esc(k)}</span>`;
  el.innerHTML = `
  <section class="wrap" aria-label="Kurs und Chart">
    <p class="krwarn" role="note"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.2 17.6 16.4H2.4z"/><path d="M10 8.2v3.6M10 14v.1"/></svg><span><b>Hohes Risiko.</b> Kryptowährungen schwanken extrem und können ganz wertlos werden. Es gibt keine Einlagensicherung. Nimm nur Geld, auf das du verzichten kannst.</span></p>
    <div class="card emcard krcard">
      <div class="krwahl" role="radiogroup" aria-label="Währung">${COINS.map(([c, n]) => `<input type="radio" name="krcoin" id="krc-${c}" value="${c}"${c === S.coin ? ' checked' : ''}><label for="krc-${c}">${zeichen(c, 'krzg')}<span>${esc(n)}</span></label>`).join('')}</div>
      <div class="emhero" aria-live="polite">
        <p class="emk" id="krk"></p>
        <p class="empreis"><b id="krpreis">–</b><small id="kreinh"></small></p>
        <p class="emsub" id="krsub"></p>
        <p class="krwas" id="krwas"></p>
        <p class="dstand" id="krquelle"></p>
      </div>
      <div class="emchartkopf">
        <div class="seg fglz emper" role="radiogroup" aria-label="Zeitraum">${PER.map(p => `<input type="radio" name="krper" id="krp-${p[0]}" value="${p[0]}"${p[0] === S.per ? ' checked' : ''}><label for="krp-${p[0]}">${fglz(p)}</label>`).join('')}</div>
        <div class="ctl emrefctl"><label for="krref">Gemessen an</label><select id="krref"></select></div>
      </div>
      <div class="chart" id="krchart"><p class="leer">Der Chart wird geladen …</p></div>
      <p class="cnote" id="krcnote"></p>
      <p class="krtausend" id="krtausend"></p>
      <div class="stats emstats" id="krstats"></div>
      <p class="krvgl" id="krvgl"></p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="krth">
    <h2 id="krth">Alle Kurse</h2>
    <div class="card krtabk">
      <table class="krtab" id="krtab">
        <thead><tr><th scope="col">Währung</th><th scope="col">Kurs</th><th scope="col">1 Tag</th><th scope="col" class="krm1">1 Monat</th><th scope="col">1 Jahr</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <p class="cnote">1 Tag: Veränderung zum Vortag in US-Dollar. 1 Monat und 1 Jahr: in Euro, gemessen an einem Börsen-Wertpapier auf die Währung, nach dessen Kosten.</p>
  </section>
  <section class="wrap sec" aria-labelledby="krkh">
    <h2 id="krkh">So kaufst du Kryptowährungen</h2>
    <p class="lead2">Drei Wege: über deine Hausbank, über eine Börse oder als Wertpapier im Depot.</p>
    <h3 class="emteil">Bei deiner Hausbank</h3>
    <ul class="emweg krbank" id="krbank"></ul>
    <h3 class="emteil">Bei einer Börse oder App</h3>
    <ol class="bsl eml krl" id="krboersen"><li class="leer">Wird geladen …</li></ol>
    <p class="cnote" id="krbnote"></p>
    <h3 class="emteil" id="krwph">Als Wertpapier im Depot</h3>
    <ul class="emweg" id="krwweg"></ul>
    <ol class="bsl eml krl" id="krwp"><li class="leer">Wird geladen …</li></ol>
    <h3 class="emteil">Mehrere Währungen in einem Wertpapier</h3>
    <ol class="bsl eml krl" id="krkorb"><li class="leer">Wird geladen …</li></ol>
    <p class="cnote" id="krwnote"></p>
  </section>
  <section class="wrap sec" aria-labelledby="krrh">
    <h2 id="krrh">Was bleibt dir?</h2>
    <p class="lead2">Rechne durch, was Kauf, Verkauf und Steuern ausmachen. Wie sich der Kurs entwickelt, weiß niemand.</p>
    <div class="card emrech">
      <form class="controls emform" id="krform" autocomplete="off" novalidate>
        <div class="ctl"><label for="krbetrag">Betrag</label><div class="unit"><input type="text" id="krbetrag" inputmode="numeric" autocomplete="off" value="${fmt(S.betrag)}"><span>€</span></div></div>
        <fieldset class="ctl"><legend>Kurs beim Verkauf</legend>
          <div class="seg krentw">${ENTW.map(v => `<input type="radio" name="krentw" id="kre-${v}" value="${v}"${v === S.entw ? ' checked' : ''}><label for="kre-${v}">${v ? esc(spz(v, 0)) : 'gleich'}</label>`).join('')}</div>
        </fieldset>
        <fieldset class="ctl emdauerctl"><legend>Wie lange du es behältst</legend>
          <div class="seg fglz krdauer">${DAUER.map(d => `<input type="radio" name="krdauer" id="krd-${d[0]}" value="${d[0]}"${d[0] === S.dauer ? ' checked' : ''}><label for="krd-${d[0]}">${fglz(d)}</label>`).join('')}</div>
        </fieldset>
      </form>
      <p class="bshint" id="krhist"></p>
      <p class="emaus" id="kraus" hidden></p>
      <div class="cmp emcmp" id="krres"></div>
      <p class="emfazit" id="krfazit"></p>
      <div class="stx" id="stx-kr" hidden></div>
      <p class="cnote" id="krrnote">Börse: Gebühr und Kursaufschlag beim Kauf und beim Verkauf, so viel wie bei einem Kauf für 500 €. Wertpapier: laufende Kosten laut Anbieter, ohne Ordergebühr und Handelsspanne deiner Bank. Volksbanken und Sparkassen fehlen hier: Bei den Volksbanken legt jede Bank ihren Preis selbst fest, bei den Sparkassen ist der Kursaufschlag nicht bekannt.</p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="krgh">
    <h2 id="krgh">Gut zu wissen</h2>
    <ul class="bsweg emwis krwis" id="krwis"></ul>
    <ul class="bsn emq" id="krq" aria-label="Quellen"></ul>
  </section>`;

  el.querySelector('.krwahl').addEventListener('change', e => { if (e.target.name === 'krcoin') coinWahl(e.target.value); });
  el.querySelector('.emper').addEventListener('change', e => { if (e.target.name === 'krper') { S.per = e.target.value; speichern(); chart(); } });
  $('krref').addEventListener('change', e => { S.ref[S.coin] = e.target.value; chart(); rechner(); });
  $('krtab').tBodies[0].addEventListener('click', e => {
    const z = e.target.closest('tr[data-coin]');
    if (!z) return;
    coinWahl(z.dataset.coin);
    karteZeigen();
  });
  const form = $('krform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    if (e.target.id !== 'krbetrag') return;
    const v = geld(e.target);
    if (!(v > 0 && v <= 1e9)) return;
    S.betrag = v; speichern(); planen();
  });
  form.addEventListener('focusout', e => { if (e.target.id === 'krbetrag') e.target.value = fmt(S.betrag); });
  form.addEventListener('change', e => {
    if (e.target.name === 'krdauer') { S.dauer = e.target.value; speichern(); rechner(); }
    else if (e.target.name === 'krentw') { S.entw = +e.target.value; speichern(); rechner(); }
  });
  $('krres').addEventListener('click', e => {
    const b = e.target.closest('button[data-w]');
    if (!b) return;
    S.wahl = b.dataset.w;
    rechner();
    $('stx-kr')?.querySelector('.stxk')?.focus({preventScroll: true});
  });
  for (const id of ['krboersen', 'krwp', 'krkorb']) $(id).addEventListener('click', klickListe);
}
function klickListe(e) {
  const zeig = e.target.closest('button[data-chart]');
  if (zeig) {
    S.ref[S.coin] = zeig.dataset.chart;
    chart(); rechner();
    karteZeigen();
    return;
  }
  const b = e.target.closest('button.bsk');
  if (!b) return;
  const id = b.dataset.id, auf = !S.offen.has(id);
  if (auf) S.offen.add(id); else S.offen.delete(id);
  const li = b.closest('li'), d = li.querySelector('.bsd');
  li.classList.toggle('auf', auf);
  b.setAttribute('aria-expanded', String(auf));
  if (auf) {
    d.innerHTML = details(id);
    d.hidden = false;
    if (bewegt()) d.animate([{opacity: 0, transform: 'perspective(1000px) translate3d(0,-8px,-30px) rotateX(-8deg)'}, {opacity: 1, transform: 'none'}], {duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)'});
  } else d.hidden = true;
}
const karteZeigen = () => document.querySelector('.krcard')?.scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'auto'});
// Die Währung steht am Bereich: danach richten sich die Farben von Kurs, Linie, Balken (index.html) und das Bild im Hintergrund (flug.js)
function faerben() {
  $('v-krypto').dataset.krypto = S.coin;
  window.anlageFlug?.krypto?.();
}
let planT = 0;
function planen() { clearTimeout(planT); planT = setTimeout(rechner, 120); }
function merkeCoin(c) {
  if (!hatCoin(c) || c === S.coin) return false;
  S.coin = c; S.wahl = ''; speichern();
  const r = $('krc-' + c); if (r) r.checked = true;
  return true;
}
function coinWahl(c) {
  if (!merkeCoin(c)) return;
  faerben();
  alles(true);
}

/* ---------- Kurs ---------- */
function preis(anim) {
  const c = S.coin, n = NAME[c], x = S.doc?.coins[c], b = $('krpreis');
  $('krk').textContent = n + '-Kurs';
  $('kreinh').textContent = 'für 1 ' + EINHEIT[c];
  $('krwas').textContent = WAS[c];
  $('krvgl').innerHTML = vglKnopf('coin-' + c, n);
  if (!x || !ok(x.eur)) {
    cancelAnimationFrame(b._r); delete b.dataset.v;
    b.textContent = '–';
    $('krsub').textContent = S.doc ? `Für ${n} gibt es gerade keinen Kurs.` : '';
    $('krquelle').textContent = '';
    return;
  }
  zahl(b, x.eur, anim);
  $('krsub').innerHTML = ok(x.diffPz) ? `<span class="${klasse(x.diffPz)}">${esc(pfeil(x.diffPz) + pz(Math.abs(x.diffPz)))}</span> zum Vortag (in US-Dollar)` : '';
  const fx = S.doc.eurusd, q = [];
  if (ok(x.usd)) q.push(`Kurs ${kurs(x.usd, 'US-$')}`);
  if (fx) q.push(`umgerechnet mit dem ${fx.quelle === 'EZB' ? 'Euro-Referenzkurs der EZB' : 'Devisenkurs'} vom ${dmy(fx.datum)} (1${NB}€${NB}=${NB}${nf(4).format(fx.wert)}${NB}US-$)`);
  if (S.doc.spotZeit) q.push('Stand ' + zeitText(S.doc.spotZeit));
  $('krquelle').textContent = q.join(NB + '· ');
}
// Kurs zählt sanft zum neuen Wert, aber nur bei gleich vielen Nachkommastellen (sonst würde die Zahl unterwegs zu breit)
function zahl(n, v, anim) {
  const alt = Number(n.dataset.v), d = stellen(v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!anim || !bewegt() || !(alt > 0) || alt === v || stellen(alt) !== d) { n.textContent = kurs(v); return; }
  const t0 = performance.now(), dauer = 620;
  const schritt = t => { const k = Math.min(1, (t - t0) / dauer), f = 1 - Math.pow(1 - k, 3); n.textContent = k < 1 ? nf(d).format(alt + (v - alt) * f) + NB + '€' : kurs(v); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}

/* ---------- Chart ---------- */
function refOptionen() {
  const sel = $('krref'), ref = refPapier(), L = produkte().filter(p => p.coin === S.coin);
  if (ref && !L.includes(ref)) L.push(ref);
  sel.innerHTML = L.map(p => `<option value="${esc(p.isin)}"${p === ref ? ' selected' : ''}>${esc(p.name)}</option>`).join('') || '<option value="">kein Wertpapier</option>';
  sel.disabled = L.length < 2;
}
function holeKurse(isin) {
  if (!S.db || !isin) return Promise.resolve(null);
  if (!S.kurse.has(isin)) S.kurse.set(isin, S.db.doc('krkurse/' + isin).get().then(s => (s.exists ? s.data() : null), () => { S.kurse.delete(isin); return null; }));
  return S.kurse.get(isin);
}
const tag = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
function reihe(k) {
  if (!k || !Array.isArray(k.p) || !/^\d{4}-\d\d-\d\d$/.test(k.t0 || '')) return null;
  const t0 = tag(k.t0), out = [];
  for (const e of k.p) if (Array.isArray(e) && ok(e[0]) && ok(e[1]) && e[1] > 0) out.push([t0 + e[0] * TAG, e[1]]);
  out.sort((a, b) => a[0] - b[0]);
  return out.length > 1 ? out : null;
}
// n Monate vor dem Tag t; gibt es den Tag dort nicht (31. Februar), zählt der letzte des Monats
function vor(t, n) {
  const d = new Date(t), m = d.getUTCFullYear() * 12 + d.getUTCMonth() - n, j = Math.floor(m / 12), mo = m - j * 12;
  return Date.UTC(j, mo, Math.min(d.getUTCDate(), new Date(Date.UTC(j, mo + 1, 0)).getUTCDate()));
}
// Kurse eines Zeitraums ab dem letzten Kurs am oder vor dem Stichtag, genau wie in update_krypto.py. null: so lange gibt es das Wertpapier noch nicht
function ausschnitt(pts, per) {
  if (per === 'max') return pts;
  const z = vor(pts[pts.length - 1][0], MONATE[per]);
  let i = pts.length - 1;
  while (i >= 0 && pts[i][0] > z) i--;
  return i >= 0 && i < pts.length - 1 && z - pts[i][0] <= 15 * TAG ? pts.slice(i) : null;
}
// Sperrt Zeiträume ohne Kurse. Der gewünschte bleibt gemerkt und gilt wieder, sobald es ihn gibt; solange zählt „Max“
function zeitraeume(pts) {
  const da = k => !!pts && !!ausschnitt(pts, k), per = !pts || da(S.per) ? S.per : 'max';
  for (const [k] of PER) { const r = $('krp-' + k); r.disabled = !da(k); r.checked = k === per; }
  return per;
}
const datumLang = t => { const d = new Date(t); return `${d.getUTCDate()}. ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
async function chart() {
  const box = $('krchart');
  if (!box || !S.doc) return;
  const nr = ++S.chartNr;
  refOptionen();
  const p = refPapier();
  kennzahlen(p);
  const leer = t => { zeitraeume(null); box.innerHTML = `<p class="leer">${esc(t)}</p>`; $('krcnote').textContent = ''; $('krtausend').textContent = ''; };
  if (!p) { leer(`Für ${NAME[S.coin]} gibt es noch keinen Kursverlauf.`); return; }
  const k = await holeKurse(p.isin);
  if (nr !== S.chartNr || !box.isConnected) return;
  const pts = reihe(k), linie = D().chartLinie;
  if (!pts || !linie) { leer('Der Kursverlauf folgt mit der nächsten Aktualisierung.'); return; }
  const per = zeitraeume(pts), s = ausschnitt(pts, per), v0 = s[0][1], v1 = s[s.length - 1][1], chg = (v1 / v0 - 1) * 100, satz = PERSATZ[per];
  linie(box, [{name: p.name, cls: 's1', pts: s.map(([t, v]) => [t, (v / v0 - 1) * 100])}], {flaeche: true, proz: true, fmt: v => spz(v, 1), tick: v => spz(v, 0), tl: datumLang,
    label: `${p.name} ${satz.toLowerCase()}: ${spz(chg, 1)}`});
  $('krcnote').innerHTML = `${esc(satz)}: <b class="${klasse(chg)}">${esc(spz(chg))}</b> · Wertentwicklung von ${esc(p.name)} in Euro, nach den laufenden Kosten des Wertpapiers`;
  const heute = 1000 * v1 / v0, tief = 1000 * Math.min(...s.map(x => x[1])) / v0, e = v => `<b>${esc(nf(0).format(v) + NB + '€')}</b>`;
  $('krtausend').innerHTML = `Aus ${e(1000)} wären ${per === 'max' ? `seit ${esc(MON[new Date(s[0][0]).getUTCMonth()])} ${new Date(s[0][0]).getUTCFullYear()}` : esc(satz.replace('In', 'in'))} ${e(heute)} geworden`
    + (tief < .97 * Math.min(1000, heute) ? `, zwischendurch waren es nur ${e(tief)}.` : '.');
}
function kennzahlen(p) {
  const st = [], z = (wert, text, cls) => st.push(`<div class="stat"><b class="${cls}">${esc(wert)}</b><span>${esc(text)}</span></div>`);
  for (const [k, t] of [['y1', 'in einem Jahr'], ['y3', 'in 3 Jahren'], ['y5', 'in 5 Jahren']]) if (ok(p?.perf[k])) z(spz(p.perf[k], 1), t, klasse(p.perf[k]));
  if (ok(p?.risk.ddmax) && p.ab) z(spz(p.risk.ddmax, 1), 'größter Rückgang seit ' + p.ab.slice(0, 4), 'down');
  $('krstats').innerHTML = st.join('');
}

/* ---------- Tabelle ---------- */
function tabelle() {
  const z = (v, cls = '') => `<td class="${[cls, klasse(v)].filter(Boolean).join(' ')}">${esc(spz(v))}</td>`;
  const k = v => esc(kurs(v)).replace(v >= 1000 ? /(,\d+)/ : '', v >= 1000 ? '<span class="krn">$1</span>' : '');
  $('krtab').tBodies[0].innerHTML = COINS.map(([c, n]) => {
    const x = S.doc.coins[c], r = refVon(c);
    return `<tr data-coin="${c}"><th scope="row"><button type="button">${zeichen(c, 'lg-opt')}<span><b>${esc(n)}</b> <small>${c.toUpperCase()}</small></span></button></th><td>${k(x?.eur)}</td>${z(x?.diffPz)}${z(r?.perf.m1, 'krm1')}${z(r?.perf.y1)}</tr>`;
  }).join('');
  tabelleWahl();
}
function tabelleWahl() {
  for (const z of $('krtab').tBodies[0].rows) { const an = z.dataset.coin === S.coin; z.classList.toggle('an', an); z.querySelector('button').setAttribute('aria-pressed', String(an)); }
}

/* ---------- Kaufwege ---------- */
// lange Texte stehen unter ihrer Bezeichnung statt rechtsbündig daneben
const dl = rows => `<dl>${rows.filter(r => r && r[1] != null && r[1] !== '').map(([k, v]) => { const l = String(v).length > 34 ? ' class="emlang"' : ''; return `<dt${l}>${esc(k)}</dt><dd${l}>${esc(v)}</dd>`; }).join('')}</dl>`;
const block = (titel, rows) => `<div class="bsb"><h4>${esc(titel)}</h4>${dl(rows)}</div>`;
function zeile(id, logo, name, sub, werte) {
  const auf = S.offen.has(id);
  return `<li class="bsr${auf ? ' auf' : ''}" id="krr-${esc(id)}"><button type="button" class="bsk" data-id="${esc(id)}" aria-expanded="${auf}" aria-controls="krx-${esc(id)}">${logo}`
    + `<span class="bsm"><b>${esc(name)}</b><small>${esc(sub)}</small></span>`
    + `<span class="bsz">${werte.map(([v, t, cls]) => `<span class="fk"><b${cls ? ` class="${cls}"` : ''}>${esc(v)}</b><span>${esc(t)}</span></span>`).join('')}</span>`
    + `${CHEV}</button><div class="bsd" id="krx-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? details(id) : ''}</div></li>`;
}
const volText = v => !ok(v) ? '–' : v >= 1e9 ? nf(1).format(v / 1e9) + ' Mrd.' + NB + '€' : v >= 1e6 ? nf(0).format(v / 1e6) + ' Mio.' + NB + '€' : 'unter 1 Mio.' + NB + '€';
const zeilePapier = p => zeile(p.isin, logoPapier(p, 'lg-row'), p.name, [p.art, p.marke, p.hinterlegt && p.coin !== 'korb' ? `mit ${NAME[p.coin]} hinterlegt` : ''].filter(Boolean).join(' · '),
  [[ok(p.ter) ? glatt(pz(p.ter)) : '–', 'Kosten im Jahr'], [volText(p.vol), 'Volumen'], [ok(p.perf.y1) ? spz(p.perf.y1, 1) : '–', '1 Jahr', klasse(p.perf.y1)], [kurs(p.kurs?.wert), 'Kurs']]);
const gebuehr = a => ok(a.gebuehrEur) ? glatt(eur2(a.gebuehrEur)) : ok(a.gebuehrPz) ? pz(a.gebuehrPz) : '–';
const anzahl = a => !a.coins ? '–' : a.coins.endsWith('+') ? 'über ' + a.coins.slice(0, -1) : a.coins;
const zeileBoerse = a => zeile(a.id, logoBoerse(a, 'lg-row'), a.name, a.lizenz ? 'Zulassung: ' + a.lizenz : 'Börse für Kryptowährungen',
  [[eur2(a.kosten500), 'Kosten für 500 €'], [gebuehr(a), 'Gebühr je Kauf'], [anzahl(a), 'Währungen'], [a.sparplan ? 'ja' : 'nein', 'Sparplan']]);
function kaufen() {
  const c = S.coin, n = NAME[c];
  $('krkh').textContent = 'So kaufst du ' + n;
  $('krbank').innerHTML = BANKEN.map(b => {
    const da = b.coins.includes(c);
    return `<li class="emw" data-bank="${b.id}"><span class="krbk">${b.logo('lg-row')}<span class="embd ${da ? 'frei' : 'offen'}">${da ? ICH : IX}${esc(n)} ${da ? 'dabei' : 'nicht dabei'}</span></span><b>${esc(b.name)}</b>`
      + `<dl>${b.zeilen.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl><ul class="bsn emq">${quellen(b.q)}</ul></li>`;
  }).join('');
  const L = boersen();
  $('krboersen').innerHTML = L.map(zeileBoerse).join('') || '<li class="leer">Die Gebühren der Börsen folgen mit der nächsten Aktualisierung.</li>';
  $('krbnote').innerHTML = L.length ? `Kosten für 500 €: Gebühr plus Kursaufschlag, wenn du für 500 € kaufst, laut ${link('Finanzfluss', BOERSEN_QUELLE)}${S.doc.anbieter.stand ? ` (Stand ${esc(dmy(S.doc.anbieter.stand))})` : ''}. Gebühren ändern sich oft: Es zählt, was beim Anbieter steht.${c === 'btc' || c === 'eth' ? '' : ` Auch ob es ${esc(n)} dort gibt, siehst du beim Anbieter.`}` : '';
  $('krwph').textContent = `${n} als Wertpapier im Depot`;
  const karte = (titel, text, marke) => `<li class="emw">${marke}<b>${esc(titel)}</b><p>${esc(text)}</p></li>`;
  $('krwweg').innerHTML = karte('Steuer nach einem Jahr: umstritten', 'Finanztip geht immer von Abgeltungsteuer aus. Steueranwälte sagen: Hast du Anspruch auf Lieferung der Währung, kann der Gewinn nach mehr als einem Jahr steuerfrei sein. Frag im Zweifel vor dem Kauf ein Steuerbüro.', `<span class="embd offen">${IQ}Vor dem Kauf prüfen</span>`)
    + karte('Schuldverschreibung statt Fonds', 'Einen Bitcoin-ETF gibt es in Deutschland nicht, weil ein ETF mehrere Werte enthalten muss. Stattdessen gibt es Wertpapiere, die dem Kurs folgen (ETC, ETN oder ETP). Geht der Herausgeber pleite, kann Geld verloren gehen.', `<span class="embd offen">${IX}Kein Sondervermögen</span>`);
  const P = produkte().filter(p => p.coin === c), K = produkte().filter(p => p.coin === 'korb');
  $('krwp').innerHTML = P.map(zeilePapier).join('') || `<li class="leer">Zu ${esc(n)} haben wir gerade keine Wertpapiere.</li>`;
  $('krkorb').innerHTML = K.map(zeilePapier).join('') || '<li class="leer">Wertpapiere mit mehreren Währungen haben wir gerade keine.</li>';
  $('krwnote').innerHTML = `Kosten im Jahr laut Anbieter, sie sind im Kurs schon abgezogen. Wertentwicklung in Euro. Zur Steuer: ${['etn', 'etp', 'tipKauf'].map(k => link(...Q[k])).join(', ')}.`;
}
function details(id) {
  const a = boersen().find(x => x.id === id), p = a ? null : produkt(id);
  if (a) {
    // Anteil des Kursaufschlags: Gesamtkosten für 500 € ohne die Gebühr
    const auf = a.kosten500 - (ok(a.gebuehrEur) ? a.gebuehrEur : ok(a.gebuehrPz) ? a.gebuehrPz * 5 : NaN);
    const raus = a.auszahlung === false ? 'nicht möglich' : a.auszahlungBtc === 0 ? 'kostenlos' : ok(a.auszahlungBtc) ? eur2(a.auszahlungBtc) : a.auszahlung ? 'möglich' : null;
    return '<div class="bsg">' + block('Kosten', [['Gebühr je Kauf', gebuehr(a)], ['Kursaufschlag bei 500\u00a0€', ok(auf) && auf > -.005 ? (auf < .005 ? 'keiner' : 'rund ' + eur2(auf)) : null], ['Zusammen bei 500\u00a0€', eur2(a.kosten500)], ['Bitcoin in eine eigene Wallet übertragen', raus]])
      + block('Der Anbieter', [['Firma', a.firma], ['Zulassung', a.lizenz], ['Währungen', anzahl(a)], ['Kleinster Kauf', ok(a.min) ? glatt(eur2(a.min)) : null], ['Sparplan', a.sparplan ? 'ja' : 'nein']]) + '</div>'
      + (GEBUEHREN[a.id] ? `<div class="fglinks">${link('Gebühren beim Anbieter ansehen' + (/\.pdf$/.test(GEBUEHREN[a.id]) ? ' (PDF)' : ''), GEBUEHREN[a.id])}</div>` : '');
  }
  if (!p) return '';
  const korb = p.coin === 'korb', pf = p.perf, rk = p.risk;
  return '<div class="bsg">'
    + block('Kosten und Steuer', [['Kosten im Jahr', ok(p.ter) ? p.ter ? pz(p.ter) + ' laut Anbieter' : 'keine laut Anbieter' : null], ['Steuer nach 1\u00a0Jahr', 'umstritten, vor dem Kauf prüfen'], ['Kauf und Verkauf', 'über dein Depot an der Börse, dazu kommt die Ordergebühr deiner Bank'],
      ['Art', `Schuldverschreibung${p.art ? ` (${p.art})` : ''}, kein Sondervermögen wie ein Fonds`]])
    + block('Das Wertpapier', [['ISIN', p.isin], ['WKN', p.wkn], ['Marke', p.marke], ['Dahinter steckt', p.hinterlegt ? (korb ? 'die Währungen selbst' : NAME[p.coin]) : 'beim Anbieter nachlesen'], ['Verwahrstelle', p.verwahrer], ['Aufgelegt', dmy(p.seit)], ['Volumen', ok(p.vol) ? volText(p.vol) : null],
      ['Risikoklasse', ok(p.sri) ? `${p.sri} von 7` : null], ['Kurs', p.kurs ? `${kurs(p.kurs.wert)} vom ${dmy(p.kurs.datum)}` : null]])
    + block('Wertentwicklung', [...[['m1', '1 Monat'], ['m6', '6 Monate'], ['y1', '1 Jahr'], ['y3', '3 Jahre'], ['y5', '5 Jahre']].map(([k, t]) => [t, ok(pf[k]) ? spz(pf[k], 1) : null]), ['Schwankung 1\u00a0Jahr', ok(rk.v1) ? pz(rk.v1, 1) : null], ['Größter Rückgang', ok(rk.ddmax) && p.ab ? `${spz(rk.ddmax, 1)} seit ${p.ab.slice(0, 4)}` : null]])
    + `</div><div class="fglinks"><button type="button" class="linkbtn" data-chart="${esc(p.isin)}">Im Chart zeigen</button>${vglKnopf(p.isin, p.name)}${p.dok.kid ? link('Basisinformationsblatt (PDF)', p.dok.kid) : ''}${p.dok.factsheet ? link('Factsheet (PDF)', p.dok.factsheet) : ''}</div>`;
}
const vglKnopf = (id, name) => window.anlageVergleich?.knopf({key: 'kr:' + id, name}) || '';

/* ---------- Rechner ---------- */
// Kosten eines Kaufs oder Verkaufs für x €: feste Gebühr plus der prozentuale Teil, beides aus den Gesamtkosten für 500 €
const kostenVon = (a, x) => { const fix = ok(a.gebuehrEur) ? a.gebuehrEur : 0; return Math.min(x, fix + x * Math.max(0, a.kosten500 - fix) / 500); };
function rechneWeg(w, A, T, g) {
  const st = ST(), r = {...w, frei: false, unterFG: false, steuer: 0};
  if (w.a) {
    const auf = kostenVon(w.a, A), wert = (A - auf) * (1 + g / 100), ab = kostenVon(w.a, wert);
    r.kosten = auf + ab; r.ende = wert - ab;
  } else {
    const wert = A * (1 + g / 100);
    r.ende = wert * Math.pow(1 - w.p.ter / 100, T); r.kosten = wert - r.ende;
  }
  r.gewinn = r.ende - A;
  if (w.a && T > 1) r.frei = true;
  else if (st) { const x = st.rechne({ertrag: r.gewinn, privat: !!w.a}); r.steuer = x.summe; r.unterFG = !!x.unterFG; }
  r.netto = r.ende - r.steuer;
  return r;
}
function wegeRechner() {
  const L = boersen(), W = [], p = refPapier()?.coin === S.coin ? refPapier() : refVon(S.coin);
  if (L.length) W.push({id: L[0].id, a: L[0], name: L[0].name, rolle: L.length > 1 ? 'günstigste Börse hier' : 'Börse'});
  if (L.length > 1) W.push({id: L[L.length - 1].id, a: L[L.length - 1], name: L[L.length - 1].name, rolle: 'teuerste Börse hier'});
  if (p && ok(p.ter)) W.push({id: p.isin, p, name: p.name, rolle: 'Wertpapier im Depot'});
  return W;
}
function rechner() {
  if (!S.gebaut || !S.doc) return;
  const A = S.betrag, d = DAUER.find(x => x[0] === S.dauer) || DAUER[1], T = d[3], st = ST(), an = !!st?.zustand().an, n = NAME[S.coin];
  const R = wegeRechner().map(w => rechneWeg(w, A, T, S.entw)), wert = r => an ? r.netto : r.ende;
  R.sort((a, b) => wert(b) - wert(a));
  if (!R.some(r => r.id === S.wahl)) S.wahl = R[0]?.id || '';
  const pf = refVon(S.coin)?.perf || {}, hist = [];
  if (ok(pf.y1)) hist.push(`im letzten Jahr ${spz(pf.y1, 0)}`);
  if (ok(pf.y3)) hist.push(`in den letzten 3 Jahren zusammen ${spz(pf.y3, 0)}`);
  $('krhist').textContent = hist.length ? `Zum Vergleich ${n}: ${hist.join(', ')}. Das sagt nichts über die Zukunft.` : '';
  const aus = $('kraus');
  aus.hidden = an;
  aus.innerHTML = an ? '' : 'Vor Steuern gerechnet. Schalte unten den <b>Steuerrechner</b> ein, dann siehst du, was dir nach Steuern bleibt.';
  const sub = r => [r.rolle, `${euro(Math.abs(r.gewinn))} ${r.gewinn >= 0 ? 'Gewinn' : 'Verlust'}`, r.kosten >= .005 ? `${euro(r.kosten)} Kosten` : 'keine Kosten',
    !an ? '' : r.steuer > 0 ? `${euro(r.steuer)} Steuer` : r.gewinn > 0 && (r.frei || r.unterFG) ? 'steuerfrei' : 'keine Steuer'].filter(Boolean).map(t => t.replace(/ /g, NB)).join(NB + '· ');
  const max = Math.max(...R.map(wert), 1);
  $('krres').innerHTML = R.map((r, i) => `<button type="button" class="cr emr${r.id === S.wahl ? ' an' : ''}" data-w="${esc(r.id)}" aria-pressed="${r.id === S.wahl}">`
    + `<span>${r.a ? logoBoerse(r.a, 'lg-opt') : logoPapier(r.p, 'lg-opt')}<span><b>${esc(r.name)}</b><small>${esc(sub(r))}</small></span></span>`
    + `<i style="width:${Math.max(2, wert(r) / max * 100).toFixed(1)}%"${i ? '' : ' class="best"'}></i><b>${esc(eur0(wert(r)))}</b></button>`).join('') || '<p class="leer">Für diese Rechnung fehlen gerade die Kosten.</p>';
  const a = R[0], z = R[R.length - 1], diff = R.length > 1 ? wert(a) - wert(z) : 0, mit = r => r.a ? `bei ${esc(r.name)}` : `mit ${esc(r.name)}`;
  $('krfazit').innerHTML = R.length < 2 ? '' : diff < 1 ? 'Alle Wege enden hier ungefähr gleich.'
    : `Nach ${esc(d[4])} bleiben dir ${mit(a)} <b>${esc(euro(diff))} mehr</b> als ${mit(z)}, ${an && a.steuer < z.steuer - 1 ? 'vor allem wegen der Steuer' : 'wegen der Kosten'}.`;
  const r = R.find(x => x.id === S.wahl);
  if (!r || !st) { st?.zeige('stx-kr', null); return; }
  const o = {ertrag: Math.round(r.gewinn * 100) / 100, was: r.gewinn < 0 ? 'Verlust' : 'Gewinn', wann: `${r.a ? 'bei' : 'mit'} ${r.name} nach ${d[4]}`};
  const plan = 'Geplant ist, die Jahresfrist für neue Käufe abzuschaffen. Beschlossen ist das nicht (Stand 23.12.2026).';
  if (r.frei) Object.assign(o, {hinweis: plan, steuerfrei: r.gewinn > 0 ? `Nach mehr als einem Jahr ist der Gewinn von ${eur2(r.gewinn)} steuerfrei (§ 23 EStG).` : 'Nach mehr als einem Jahr zählt ein Verlust bei der Steuer nicht. Du kannst ihn also nicht mit Gewinnen verrechnen.'});
  else if (r.a) Object.assign(o, {privat: true}, r.gewinn < 0 ? {hinweis: 'Einen Verlust kannst du nur mit Gewinnen aus anderen privaten Verkäufen verrechnen, nicht mit Zinsen oder Dividenden.'} : {});
  else o.hinweis = 'Ob der Gewinn nach mehr als einem Jahr steuerfrei ist, ist bei diesen Wertpapieren umstritten. Wir rechnen vorsichtig mit Abgeltungsteuer.';
  st.zeige('stx-kr', o);
}

/* ---------- Gut zu wissen ---------- */
function wissen() {
  $('krwis').innerHTML = [
    ['Nur ein kleiner Teil', 'Der Kurs kann in wenigen Wochen stark fallen, im schlimmsten Fall wird eine Währung wertlos. Die Verbraucherzentrale hält das für ungeeignet, um Vermögen aufzubauen, und nennt höchstens fünf Prozent als Beimischung.'],
    ['Kein Schutz wie beim Sparkonto', 'Es gibt keine gesetzliche Einlagensicherung und in der Regel auch keine Anlegerentschädigung. Geht ein Anbieter pleite, kann Geld verloren gehen.'],
    ['Keine Zinsen, keine Dividende', 'Von sich aus zahlen Kryptowährungen keine Zinsen. Du verdienst nur, wenn später jemand mehr bezahlt als du.'],
    ['Steuer: ein Jahr und ein Tag', 'Direkt gekauft ist der Gewinn nach mehr als einem Jahr steuerfrei. Verkaufst du früher, zählt dein persönlicher Steuersatz, sobald alle privaten Verkaufsgewinne im Jahr zusammen 1.000 € erreichen. Auch der Tausch in eine andere Währung ist ein Verkauf.'],
    ['Die Steuer könnte sich ändern', 'Das Finanzministerium will die Jahresfrist für neue Käufe abschaffen und 25 % Abgeltungsteuer verlangen. Das ist nicht beschlossen (Stand 23.12.2026). Ob und ab wann es kommt, ist offen.'],
    ['Das Finanzamt erfährt davon', 'Anbieter erfassen seit 2026 alle Käufe und Verkäufe und melden sie ab 2027 an das Bundeszentralamt für Steuern. Steuern behalten sie bei direkt gekauften Währungen nicht ein: Gewinne trägst du selbst in die Steuererklärung ein.'],
    ['Was ist eine Wallet?', 'Eine digitale Geldbörse. Darin liegen die Schlüssel, mit denen du über deine Währungen verfügst. Meist verwahrt sie der Anbieter für dich, du kannst sie auch selbst verwalten.'],
    ['Zugangsdaten sind wie Bargeld', 'Wer deine Zugangsdaten hat, kann alles wegbuchen, und das lässt sich nicht zurückholen. Verlierst du die Schlüssel deiner eigenen Wallet, ist das Geld weg.'],
    ['Vorsicht vor Betrug', 'Betrüger werben mit gefälschten Anzeigen von Prominenten und versprechen schnelle Gewinne. Kaufe nur bei Anbietern mit Zulassung in der EU und gib die Adresse selbst ein.'],
  ].map(([t, x]) => `<li><b>${esc(t)}</b><p>${esc(x)}</p></li>`).join('');
  $('krq').innerHTML = quellen(['bafin', 'bafin2', 'vz', 'vz2', 'test', 'tip', 'tipSteuer', 'fluss', 'reform', 'reform2', 'melden']);
}

/* ---------- Gesamtbild ---------- */
function alles(anim) {
  stand();
  if (!S.gebaut || !S.doc) return;
  preis(anim);
  chart();
  if (anim) tabelleWahl(); else tabelle();
  kaufen();
  rechner();
  wissen();
}
function zeigen() {
  bauen();
  if (!S.doc) { stand(); return; }
  alles(false);
}
const istDa = () => window.anlageZiel?.v === 'krypto';
function stand() {
  const el = $('krstand');
  if (!el) return;
  $('kr-inhalt').hidden = !S.doc && !!S.fehler;
  if (!S.doc) { el.textContent = S.fehler || 'Kurse werden geladen …'; return; }
  const n = COINS.filter(([c]) => ok(S.doc.coins[c]?.eur)).length, t = [`${n} Kryptowährungen und ${produkte().length} Wertpapiere`];
  if (S.doc.spotZeit) t.push('Kurse\u00a0vom\u00a0' + zeitText(S.doc.spotZeit));
  el.textContent = t.join('\u00a0· ');
}
function kachel() {
  const z = $('t-kr-zins'), l = $('t-kr-live');
  if (!z || !l) return;
  const b = S.doc?.coins.btc, e = S.doc?.coins.eth;
  if (!b || !ok(b.eur)) { z.textContent = ''; l.textContent = ''; return; }
  z.innerHTML = `${esc(nf(0).format(Math.round(b.eur)))}<small>€</small>`;
  l.innerHTML = `1 Bitcoin${ok(b.diffPz) ? ` · <span class="${klasse(b.diffPz)}">${esc(pfeil(b.diffPz) + pz(Math.abs(b.diffPz)))}</span>` : ''}${e && ok(e.eur) ? ` · 1 Ether ${esc(kurs(e.eur))}` : ''}`;
}

/* ---------- Für Startseite und Suche ---------- */
// p: {coin} | {isin} | {boerse}; Wertpapier und Börse klappen auf
function zeige(p) {
  bauen();
  const x = produkt(p?.isin), a = boersen().find(b => b.id === p?.boerse), id = x?.isin || a?.id || '';
  merkeCoin(p?.coin || (x && x.coin !== 'korb' ? x.coin : ''));
  if (id) S.offen.add(id);
  faerben();
  if (S.doc) alles(false);
  const hin = () => requestAnimationFrame(() => {
    const li = id ? $('krr-' + id) : null;
    if (li) { li.scrollIntoView({block: 'center', behavior: bewegt() ? 'smooth' : 'auto'}); li.querySelector('button')?.focus({preventScroll: true}); }
  });
  if (!istDa()) { addEventListener('ansicht', hin, {once: true}); location.hash = 'krypto'; }
  else if (id) hin();
  else karteZeigen();
}
// v: Suche auf der Seite „Vergleich“, dort gibt es keine Börsen
function suche(tok, _, v) {
  if (!S.doc || !tok.length || (tok.length === 1 && tok[0] === 'uni')) return [];  // „uni“ meint die Fonds von Union Investment
  const T = [], allg = /^(krypto|crypto|coin|blockchain|waehrung|wahrung)/.test(tok[0]), alle = s => tok.every(w => s.includes(w));
  COINS.forEach(([c, n], i) => {
    const x = S.doc.coins[c];
    if (!ok(x?.eur) || !alle(norm(`${n} ${c} ${EINHEIT[c]} ${WORTE[c]} ${n}kurs krypto kryptowährung kryptowaehrung crypto coin blockchain`))) return;
    const genau = [n, c, EINHEIT[c], WORTE[c]].some(w => w && norm(w).startsWith(tok[0]));
    T.push([(allg ? 500 : genau ? 400 : 250) - i, {
      html: `${zeichen(c, 'lg-opt')}<span class="ot"><span class="sr">Kryptowährung: </span><b>${esc(n)}</b><small>${esc(ok(x.diffPz) ? pfeil(x.diffPz) + pz(Math.abs(x.diffPz)) + ' zum Vortag' : 'Kryptowährung')}</small></span><span class="ow">${esc(kurs(x.eur))}<small>1 ${esc(EINHEIT[c])}</small></span>`,
      p: {key: 'kr:coin-' + c, name: n}, go: () => zeige({coin: c})}]);
  });
  for (const p of produkte()) {
    const was = p.coin === 'korb' ? 'Mehrere Währungen' : NAME[p.coin];
    if (!alle(norm(`${p.name} ${p.isin} ${p.wkn || ''} ${was} ${p.coin} ${p.marke || ''} ${p.art || ''} krypto kryptowährung crypto wertpapier`))) continue;
    const nm = norm(p.name);
    T.push([(alle(nm) ? 200 : 0) + (nm.startsWith(tok[0]) ? 20 : 0) + Math.min(10, (p.vol || 0) / 2e8), {
      html: `${logoPapier(p, 'lg-opt')}<span class="ot"><span class="sr">Krypto-Wertpapier: </span><b>${esc(p.name)}</b><small>${esc(['Wertpapier auf ' + (p.coin === 'korb' ? 'mehrere Währungen' : was), ok(p.ter) ? glatt(pz(p.ter)) + ' im Jahr' : ''].filter(Boolean).join(' · '))}</small></span><span class="ow">${esc(kurs(p.kurs?.wert))}<small>Kurs</small></span>`,
      p: {key: 'kr:' + p.isin, name: p.name}, go: () => zeige({isin: p.isin})}]);
  }
  if (!v) for (const a of boersen()) {
    if (!alle(norm(`${a.name} ${a.firma || ''} krypto kryptobörse crypto`)) || allg) continue;
    T.push([norm(a.name).startsWith(tok[0]) ? 240 : 150, {
      html: `${logoBoerse(a, 'lg-opt')}<span class="ot"><span class="sr">Krypto-Börse: </span><b>${esc(a.name)}</b><small>Kryptowährungen kaufen</small></span><span class="ow">${esc(eur2(a.kosten500))}<small>Kosten für 500 €</small></span>`,
      go: () => zeige({boerse: a.id})}]);
  }
  if (!T.length) return [];
  T.sort((x, y) => y[0] - x[0]);
  const items = T.slice(0, 4).map(x => x[1]);
  if (T.length > 4) items.push({mehr: true, html: 'Alle Kryptowährungen ›', go: () => { location.hash = 'krypto'; }});
  return items;
}

/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// id: coin-KENNUNG (direkt gekauft) oder ISIN. undefined: lädt noch, null: gibt es nicht mehr
function vglFakten(id, {A, J}) {
  if (!S.doc) return S.da ? null : undefined;
  const V = window.anlageVergleich, direkt = id.startsWith('coin-'), c = direkt ? id.slice(5) : produkt(id)?.coin, p = direkt ? (hatCoin(c) ? refVon(c) : null) : produkt(id);
  const x = direkt && hatCoin(c) ? S.doc.coins[c] : null;
  if (direkt ? !x : !p) return null;
  const n = direkt ? NAME[c] : p.name, v = p?.perf['y' + J], zeit = J === 1 ? 'im letzten Jahr' : `in den letzten ${J} Jahren zusammen`, dd = p?.risk.ddmax, jahr = p?.ab?.slice(0, 4), L = boersen();
  const tief = ok(dd) && jahr ? ` Seit ${jahr} ging es vom höchsten zum tiefsten Stand schon einmal um ${pz(Math.abs(dd), 0)} nach unten.` : '';
  return {
    name: n, kurz: V.kuerze(n, 60), art: direkt ? 'Kryptowährung, direkt gekauft' : `Krypto-Wertpapier${p.art ? ` (${p.art})` : ''}`, logo: cls => direkt ? zeichen(c, cls) : logoPapier(p, cls),
    zeig: () => zeige(direkt ? {coin: c} : {isin: id}),
    zahl: direkt ? (ok(x.eur) ? {v: kurs(x.eur), t: 'Kurs für 1 ' + EINHEIT[c]} : {v: 'kein Kurs', t: 'gerade keiner da'}) : ok(p.perf.y1) ? {v: spz(p.perf.y1), t: 'im letzten Jahr'} : {v: p.kurs ? kurs(p.kurs.wert) : 'kein Kurs', t: 'Kurs'},
    ertrag: ok(v) ? {summe: A * v / 100, jahre: J, art: 'rueck', wie: `${spz(v)} ${zeit}${direkt ? `, gemessen am Wertpapier ${V.kuerze(p.name, 60)}` : ''}`, steuer: !direkt ? {} : J > 1 ? {steuerfrei: true} : {privat: true}} : null,
    warum: `Es gibt noch keine Zahlen für ${J === 1 ? 'ein Jahr' : J + ' Jahre'}${p?.ab ? `: Kurse haben wir erst seit dem ${dmy(p.ab)}` : ''}.`,
    warn: ['Kryptowährungen schwanken extrem und können ganz wertlos werden. Nimm nur Geld, auf das du verzichten kannst.'],
    fragen: {
      zusage: ['Nichts', 'Kryptowährungen zahlen von sich aus keine Zinsen. Du verdienst nur, wenn der Kurs steigt.' + tief],
      sicher: direkt ? ['Keine Einlagensicherung', 'Es gibt keine gesetzliche Einlagensicherung. Im schlimmsten Fall ist alles weg: wenn die Währung wertlos wird, der Anbieter pleitegeht oder jemand an deine Zugangsdaten kommt.']
        : ['Kursrisiko und Risiko des Herausgebers', `Das Wertpapier ist eine Schuldverschreibung, kein Sondervermögen wie ein Fonds. Geht der Herausgeber pleite, kann Geld verloren gehen.${p.verwahrer ? ` Verwahrt werden die Kryptowerte bei ${V.satz(p.verwahrer)}` : ''}${ok(p.sri) ? ` Risikoklasse ${p.sri} von 7.` : ''}`],
      frei: direkt ? ['Jederzeit, zum Kurs des Augenblicks', 'Gehandelt wird rund um die Uhr, auch am Wochenende. Du bekommst, was deine Währung in dem Moment wert ist.'] : ['Jeden Börsentag', 'Du kannst an jedem Handelstag an der Börse verkaufen, zum Kurs des Tages.'],
      kosten: direkt ? (L.length > 1 ? [`${eur2(L[0].kosten500)} bis ${eur2(L[L.length - 1].kosten500)} je 500 €`, `So viel kosten Gebühr und Kursaufschlag beim Kauf für 500 €, je nach Börse. Beim Verkauf fällt das noch einmal an.${p ? ' In der Wertentwicklung stecken stattdessen die laufenden Kosten des Wertpapiers.' : ''}`] : ['Gebühr und Kursaufschlag', 'Beim Kauf und beim Verkauf zahlst du eine Gebühr und meist einen Aufschlag auf den Kurs. Wie viel, steht beim Anbieter.'])
        : [ok(p.ter) ? (p.ter ? `${pz(p.ter)} im Jahr` : 'Keine laufenden Kosten') : 'Siehe Anbieter', (ok(p.ter) && p.ter ? `${pz(p.ter)} laufende Kosten laut Anbieter, in der Wertentwicklung schon abgezogen.` : 'Die Kosten stehen im Basisinformationsblatt.') + ' Ordergebühren und Depotkosten hängen von deiner Bank ab.'],
      steuer: direkt ? ['Nach mehr als einem Jahr steuerfrei', 'Nach mehr als einem Jahr ist der Gewinn steuerfrei (§ 23 EStG). Verkaufst du früher, zählt dein persönlicher Steuersatz, sobald alle privaten Verkaufsgewinne im Jahr zusammen 1.000 € erreichen. Für neue Käufe soll sich das ändern, das ist aber nicht beschlossen (Stand 23.12.2026).']
        : ['Vor dem Kauf prüfen', 'Ob der Gewinn nach mehr als einem Jahr steuerfrei ist, ist bei diesen Wertpapieren umstritten. Nach Steuern rechnen wir hier vorsichtig mit Abgeltungsteuer.'],
    },
    daten: (direkt ? [['Kurs', ok(x.eur) ? kurs(x.eur) + ' für 1 ' + EINHEIT[c] : ''], ['Kurs in US-Dollar', ok(x.usd) ? kurs(x.usd, 'US-$') : ''], ['Stand', S.doc.spotZeit ? zeitText(S.doc.spotZeit) : ''], ['Was es ist', WAS[c]]]
      : [['ISIN', p.isin], ['Marke', p.marke], ['Folgt', p.coin === 'korb' ? 'mehreren Kryptowährungen' : NAME[p.coin]], ['Kurs', p.kurs ? `${kurs(p.kurs.wert)} vom ${dmy(p.kurs.datum)}` : ''], ['Verwahrstelle', p.verwahrer], ['Aufgelegt', dmy(p.seit)]])
      .filter(z => z[1]).map(([k, t]) => [k, V.kuerze(t, 200)]),
  };
}
Object.assign(D(), {krSuche: suche, krZeige: zeige, krVgl: vglFakten, krForm: c => ZEICHEN[hatCoin(c) ? c : 'btc']});

/* ---------- Datenbank ---------- */
// Nimmt nur, was brauchbar ist: ein fehlendes oder falsches Feld kostet nie mehr als dieses Feld
function aufbereiten(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const t = (v, n = 90) => typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null, zahl = (v, von, bis) => ok(v) && v >= von && v <= bis ? v : null, tagText = v => /^\d{4}-\d\d-\d\d/.test(v) && typeof v === 'string' ? v.slice(0, 10) : null;
  const zahlen = o => { const out = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (ok(v)) out[k] = v; return out; };
  const coins = {};
  for (const [c] of COINS) {
    const x = doc.coins?.[c];
    if (x && typeof x === 'object') coins[c] = {eur: zahl(x.eur, 1e-9, 1e8), usd: zahl(x.usd, 1e-9, 1e8), diffPz: zahl(x.diffPz, -100, 1000), ref: t(x.ref, 12)};
  }
  const P = [];
  for (const p of Array.isArray(doc.produkte) ? doc.produkte : []) {
    if (!p || typeof p.isin !== 'string' || !/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(p.isin) || !t(p.name) || !(hatCoin(p.coin) || p.coin === 'korb')) continue;
    P.push({isin: p.isin, wkn: t(p.wkn, 8) || (/^DE000/.test(p.isin) ? p.isin.slice(5, 11) : null), name: t(p.name), coin: p.coin, marke: t(p.marke, 40), ter: zahl(p.ter, 0, 10), art: /^ET[CNP]$/.test(p.art) ? p.art : null, seit: tagText(p.seit),
      vol: zahl(p.vol, 0, 1e13), sri: Number.isInteger(p.sri) ? zahl(p.sri, 1, 7) : null, verwahrer: t(p.verwahrer, 80), hinterlegt: p.hinterlegt === true, dok: {kid: okUrl(p.dok?.kid), factsheet: okUrl(p.dok?.factsheet)},
      perf: zahlen(p.perf), risk: zahlen(p.risk), ab: tagText(p.ab), kurs: p.kurs && zahl(p.kurs.wert, 1e-9, 1e8) && tagText(p.kurs.datum) ? {wert: p.kurs.wert, datum: tagText(p.kurs.datum)} : null});
  }
  // günstigste zuerst, bei gleichen Kosten das größte
  const teuer = p => p.ter ?? 99;
  P.sort((a, b) => teuer(a) - teuer(b) || (b.vol || 0) - (a.vol || 0));
  const L = [];
  for (const a of Array.isArray(doc.anbieter?.liste) ? doc.anbieter.liste : []) {
    if (!a || !/^[a-z0-9-]{2,30}$/.test(a.id) || typeof a.id !== 'string' || !t(a.name, 40) || !zahl(a.kosten500, .01, 100)) continue;
    L.push({id: a.id, name: t(a.name, 40), firma: t(a.firma, 80), lizenz: t(a.lizenz, 40), kosten500: a.kosten500, gebuehrPz: zahl(a.gebuehrPz, 0, 20), gebuehrEur: zahl(a.gebuehrEur, 0, 50), coins: /^\d{1,5}\+?$/.test(a.coins) ? String(a.coins) : null,
      sparplan: a.sparplan === true, auszahlung: typeof a.auszahlung === 'boolean' ? a.auszahlung : null, auszahlungBtc: zahl(a.auszahlungBtc, 0, 200), min: zahl(a.min, 0, 1e4)});
  }
  L.sort((a, b) => a.kosten500 - b.kosten500);
  if (!P.length && !Object.values(coins).some(x => x.eur)) return null;
  return {coins, produkte: P, anbieter: {stand: tagText(doc.anbieter?.stand), liste: L}, eurusd: doc.eurusd && zahl(doc.eurusd.wert, .1, 10) && tagText(doc.eurusd.datum) ? {wert: doc.eurusd.wert, datum: tagText(doc.eurusd.datum), quelle: doc.eurusd.quelle === 'EZB' ? 'EZB' : ''} : null,
    spotZeit: typeof doc.spotZeit === 'string' && zeitText(doc.spotZeit) ? doc.spotZeit : null};
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Kurse können hier nicht geladen werden.'; stand(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) { S.fehler = 'Die Kurse antworten gerade nicht. Bitte später noch einmal öffnen.'; stand(); } }, 10000);
  let db = null;
  try { db = await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Kurse können hier gerade nicht geladen werden.'; stand(); return; }
  S.db = db;
  db.collection('krypto').onSnapshot(snap => {
    let doc = null;
    for (const d of snap.docs) if (d.id === 'liste') doc = d.data();
    const x = aufbereiten(doc);
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    if (x) { S.doc = x; S.fehler = ''; S.kurse.clear(); }
    else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Kurse gespeichert.'; }
    if (S.gebaut && S.doc) alles(false); else stand();
    kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'kr'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Kurse konnten nicht geladen werden.'; stand(); });
}
document.addEventListener('anlage-steuer', () => { if (S.gebaut && S.doc) rechner(); });
addEventListener('ansicht', e => {
  if (e.detail?.v !== 'krypto') return;
  merkeCoin(e.detail.coin);
  faerben();
  zeigen();
});
let rsT = 0, rsW = innerWidth;
addEventListener('resize', () => {
  if (!istDa() || innerWidth === rsW) return;
  rsW = innerWidth;
  clearTimeout(rsT);
  rsT = setTimeout(() => chart(), 200);
});
if (istDa()) merkeCoin(window.anlageZiel.coin);
faerben();
if (istDa()) zeigen();
verbinde();
})();
