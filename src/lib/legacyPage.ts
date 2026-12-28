// Halaman form member (/) dan validasi leader (/?page=leader). Dulu disalin dari Code-satu-file.txt
// (Apps Script v1.8); sekarang file inilah sumbernya, Apps Script tidak dipakai lagi.
// Teks mentah (String.raw): jangan pakai backtick atau ${ di dalamnya.
export const PAGE_HTML: string = String.raw`<!DOCTYPE html>
<html lang="id">
<head>
<base target="_top">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<script>/* HP: tampilan 20% lebih kecil supaya layar tidak terlalu penuh (permintaan 25 Okt). Lebar layout dibuat 1/0,8 lebar layar, browser mengecilkan sendiri. */
(function(){try{var w=Math.min(screen.width||0,window.innerWidth||0);if(w&&w<600){document.querySelector('meta[name=viewport]').setAttribute('content','width='+Math.round(w/0.8)+', user-scalable=no');}}catch(e){}})();</script>
<title>QA Production</title>
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-weight:400 800;font-display:swap;src:url(/fonts/plus-jakarta-sans-latin.woff2) format('woff2')}
:root{
  --red:#9B1B1F; --red-d:#7F1519; --red-soft:#F8E8E8; --green:#166534; --green-soft:#DCFCE7;
  --brand:#2F855A; --brand-d:#276749; --brand-soft:#EAF5EE; /* v7.11: warna utama form hijau daun (Anton 28 Des 2026: ungu terlalu terang di mata); --red tetap untuk tanda bahaya */
  --ink:#16181D; --ink2:#4A4F5A; --muted:#8A909C; --line:#E7E8EC; --line2:#F0F1F4;
  --bg:#F5F6F8; --card:#FFFFFF; --ok:#12805C; --ok-soft:#E7F6EF; --warn:#B4600B; --warn-soft:#FFF4E5;
  --r:16px; --shadow:0 1px 2px rgba(16,24,40,.04),0 4px 16px rgba(16,24,40,.06);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;background:var(--bg);color:var(--ink);font-family:'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.45}
button,input,textarea{font:inherit;color:inherit}
.wrap{max-width:760px;margin:0 auto;padding:0 16px 150px}
/* Header */
.hero{background:var(--brand);color:#fff}
.hero-in{max-width:760px;margin:0 auto;padding:18px 16px 16px;display:flex;align-items:center;gap:14px}
.hero img{height:26px;width:auto;display:block}
.hero .logo{background:#fff;border-radius:9px;padding:5px 7px;flex:none}
.hero .t{min-width:0}
.hero h1{margin:0;font-size:18px;font-weight:800;letter-spacing:-.01em}
.hero p{margin:2px 0 0;color:rgba(255,255,255,.85);font-size:13px}
.accent{display:none}
/* Sections */
.sec-h{display:flex;align-items:center;justify-content:space-between;margin:26px 2px 10px}
.sec-h h2{margin:0;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink2)}
.sec-h .cnt{font-size:12px;color:var(--muted);font-weight:600}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);padding:16px}
.grid{display:grid;gap:12px}
.g2{grid-template-columns:1fr 1fr}
.g4{grid-template-columns:repeat(4,1fr)}
@media(max-width:560px){.g4{grid-template-columns:1fr 1fr}}
label.f{display:block}
.lb{display:block;font-size:12px;font-weight:600;color:var(--ink2);margin:0 0 6px}
.lb .req{color:var(--red)}
.in,.pick{width:100%;height:48px;border:1.5px solid var(--line);border-radius:12px;background:#fff;padding:0 14px;outline:none;transition:border-color .15s,box-shadow .15s;font-size:15px}
.in:focus,.pick:focus{border-color:var(--ink);box-shadow:0 0 0 4px rgba(22,24,29,.06)}
textarea.in{height:auto;min-height:48px;padding:12px 14px;resize:vertical}
.in.num{font-variant-numeric:tabular-nums;font-weight:600}
.pick{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer}
.pick span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pick .ph{color:var(--muted);font-weight:400}
.pick svg{flex:none;color:var(--muted)}
.pick:disabled{background:var(--line2);cursor:not-allowed}
.err .in,.err .pick{border-color:var(--red);background:#FFFAFA}
.hint{font-size:12px;color:var(--muted);margin-top:6px}
.notice{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;font-size:13px;background:var(--warn-soft);color:var(--warn)}
.notice.ok{background:var(--ok-soft);color:var(--ok)}
/* Segmented */
.seg{display:flex;gap:6px;flex-wrap:wrap}
.seg button{height:40px;min-width:56px;padding:0 14px;border-radius:10px;border:1.5px solid var(--line);background:#fff;font-weight:700;cursor:pointer}
.seg button.on{background:var(--ink);border-color:var(--ink);color:#fff}
/* Item cards */
.item{padding:0;overflow:hidden;margin-bottom:12px}
.item-h{display:flex;align-items:center;gap:12px;padding:14px 16px;cursor:pointer;user-select:none}
.badge{flex:none;width:30px;height:30px;border-radius:9px;background:var(--brand);color:#fff;font-weight:800;font-size:13px;display:grid;place-items:center}
.item-h .ttl{flex:1;min-width:0}
.item-h .ttl b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.item-h .ttl small{display:block;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.icon-btn{flex:none;width:36px;height:36px;border-radius:10px;border:none;background:transparent;color:var(--ink2);display:grid;place-items:center;cursor:pointer}
.icon-btn:hover{background:var(--line2)}
.chev{transition:transform .2s}
.item.closed .chev{transform:rotate(-90deg)}
.item-b{padding:4px 16px 16px;border-top:1px solid var(--line2)}
.item.closed .item-b{display:none}
.item.invalid{border-color:var(--red)}
.sub{margin:18px 0 10px;font-size:12px;font-weight:700;color:var(--ink2);display:flex;align-items:center;gap:8px}
.sub::after{content:"";flex:1;height:1px;background:var(--line2)}
.pair{border:1px solid var(--line2);border-radius:12px;padding:12px;background:#FAFAFB}
.pair .ph{font-size:12px;font-weight:700;margin-bottom:8px;display:flex;justify-content:space-between}
.pair .ph em{font-style:normal;color:var(--muted);font-weight:600}
.ng-t{width:100%;display:flex;align-items:center;justify-content:space-between;background:#FAFAFB;border:1px dashed var(--line);border-radius:12px;padding:12px 14px;cursor:pointer;font-weight:600;margin-top:14px}
.ng-t .tot{font-size:12px;padding:3px 9px;border-radius:99px;background:var(--line2);color:var(--ink2)}
.ng-t .tot.has{background:var(--red-soft);color:var(--red-d)}
.ng-g{display:none;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:10px}
.ng-g.open{display:grid}
@media(min-width:561px){.ng-g{grid-template-columns:repeat(5,1fr)}}
.ng-g .lb{font-size:11px;min-height:28px;line-height:1.25}
.add{width:100%;height:56px;border-radius:var(--r);border:1.5px dashed #C9CCD3;background:transparent;font-weight:700;color:var(--ink2);display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.add:hover{border-color:var(--ink);color:var(--ink);background:#fff}
.lt-row{display:grid;grid-template-columns:1fr 110px 36px;gap:10px;align-items:end;padding:12px 0;border-bottom:1px solid var(--line2)}
.lt-row:first-child{padding-top:0}
.lt-row .rm{grid-column:1/3}
@media(max-width:560px){.lt-row{grid-template-columns:1fr 92px 36px}}
.empty{color:var(--muted);font-size:13px;text-align:center;padding:4px 0 12px}
/* Bottom bar */
.bar{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.96);backdrop-filter:blur(10px);border-top:1px solid var(--line);z-index:20}
.bar-in{max-width:760px;margin:0 auto;padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:14px}
.stats{flex:1;display:flex;gap:18px;min-width:0;overflow-x:auto}
.stat small{display:block;font-size:11px;color:var(--muted);font-weight:600;white-space:nowrap}
.stat b{font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}
.stat b.over{color:var(--warn)}
.btn{height:50px;padding:0 22px;border-radius:14px;border:none;background:var(--brand);color:#fff;font-weight:800;font-size:15px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;box-shadow:0 6px 16px rgba(47,133,90,.22);white-space:nowrap}
.btn:hover{background:var(--brand-d)}
.btn:disabled{opacity:.5;box-shadow:none;cursor:default}
.btn.ghost{background:#fff;color:var(--ink);border:1.5px solid var(--line);box-shadow:none}
@media(max-width:420px){.stats{gap:12px}.stat b{font-size:14px}.btn{padding:0 16px}}
/* Sheets / modal */
.ov{position:fixed;inset:0;background:rgba(16,18,24,.45);z-index:40;display:none;align-items:flex-end;justify-content:center}
.ov.open{display:flex;animation:ovIn .18s ease-out}
@keyframes ovIn{from{background:rgba(16,18,24,0)}}
.sheet{background:#fff;width:100%;max-width:560px;max-height:86vh;border-radius:20px 20px 0 0;display:flex;flex-direction:column;animation:up .22s cubic-bezier(.2,.7,.2,1)}
@media(min-width:640px){.ov{align-items:center}.sheet{border-radius:20px;max-height:80vh;animation-name:pop}}
@keyframes pop{from{transform:scale(.96);opacity:0}to{transform:none;opacity:1}}
@keyframes up{from{transform:translateY(30px);opacity:.4}to{transform:none;opacity:1}}
.sheet-h{padding:18px 18px 10px}
.sheet-h h3{margin:0 0 12px;font-size:17px}
.search{position:relative}
.search input{padding-left:42px}
.search svg{position:absolute;left:14px;top:14px;color:var(--muted)}
.opts{overflow:auto;padding:4px 10px 16px}
.opt{width:100%;text-align:left;padding:13px 12px;border:none;background:none;border-radius:10px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px}
.opt:hover,.opt.hl{background:var(--line2)}
.opt.sel{font-weight:700;color:var(--brand-d)}
.opt small{color:var(--muted);font-size:12px;font-weight:500;text-align:right}
.opt>span{white-space:nowrap}
.opt-h{padding:12px 12px 4px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.opt small.alt{color:var(--warn)}
.sheet-f{padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--line);display:flex;gap:10px;justify-content:flex-end}
.rv{padding:0 18px 8px;overflow:auto}
.rv table{width:100%;border-collapse:collapse;font-size:13px}
.rv th{text-align:left;color:var(--muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.04em;padding:8px 6px;border-bottom:1px solid var(--line)}
.rv td{padding:9px 6px;border-bottom:1px solid var(--line2);vertical-align:top}
.rv td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.rv .meta{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;margin:0 0 12px;color:var(--ink2)}
.rv .warns{margin:10px 0 4px}
/* Done */
.done{display:none;text-align:center;padding:60px 16px}
.done .ck{width:76px;height:76px;border-radius:50%;background:var(--ok-soft);color:var(--ok);display:grid;place-items:center;margin:0 auto 18px;animation:pop .35s ease}
@keyframes pop{from{transform:scale(.6)}to{transform:none}}
.done h2{margin:0 0 6px;font-size:22px}
.done p{color:var(--ink2);margin:0 0 24px}
.done .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.loading{padding:80px 16px;text-align:center;color:var(--muted)}
.spin{width:28px;height:28px;border:3px solid var(--line);border-top-color:var(--brand);border-radius:50%;animation:sp 0.8s linear infinite;margin:0 auto 12px}
.btn .spin{width:18px;height:18px;margin:0;border-color:rgba(255,255,255,.35);border-top-color:#fff}
@keyframes sp{to{transform:rotate(360deg)}}
.hero-in .mode{margin-left:auto;font-size:13px;font-weight:700;color:#fff;text-decoration:none;border:1.5px solid rgba(255,255,255,.5);border-radius:10px;padding:8px 12px;white-space:nowrap}
.hero-in .mode:hover{background:rgba(255,255,255,.12)}
.subs{margin-top:12px;display:grid;gap:8px}
.subrow{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:12px;background:#FAFAFB;border:1px solid var(--line2);font-size:13px}
.subrow .grow{flex:1;min-width:0}
.pill{flex:none;font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:var(--line2);color:var(--ink2);white-space:nowrap}
.pill.w{background:var(--warn-soft);color:var(--warn)}.pill.ok{background:var(--ok-soft);color:var(--ok)}.pill.no{background:var(--red-soft);color:var(--red-d)}
.tabs{display:flex;gap:6px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:5px;margin-top:20px}
.tabs button{flex:1;height:42px;border:none;background:none;border-radius:10px;font-weight:700;color:var(--ink2);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}
.tabs button.on{background:var(--ink);color:#fff}
.tabs .c{font-size:11px;padding:2px 7px;border-radius:99px;background:var(--line2);color:var(--ink2)}
.tabs button.on .c{background:rgba(255,255,255,.2);color:#fff}
.lbar{display:flex;gap:10px;align-items:center;margin:14px 0 10px;flex-wrap:wrap}
.lbar .in{width:auto;height:42px;flex:1;min-width:150px}
.sc{margin-bottom:12px;padding:0;overflow:hidden}
.sc-h{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;cursor:pointer}
.sc-h input[type=checkbox]{width:20px;height:20px;margin:6px 0 0;accent-color:var(--brand);flex:none}
.sc-h .ttl{flex:1;min-width:0}
.sc-h .ttl b{display:block;font-size:15px}
.sc-h .ttl small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.chip{font-size:12px;font-weight:600;padding:4px 9px;border-radius:8px;background:var(--line2);color:var(--ink2)}
.sc-b{display:none;border-top:1px solid var(--line2);padding:12px 16px 16px}
.sc.open .sc-b{display:block}
.sc-b .rv{padding:0}
.sc-f{display:flex;gap:10px;justify-content:flex-end;margin-top:14px}
.sc-f .btn{height:44px;padding:0 18px;font-size:14px}
.btn.dark{background:var(--ink);box-shadow:none}
.ed-it{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:12px}
.ed-h{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.ed-h .grow{flex:1;min-width:0}.ed-h small{display:block;color:var(--muted);font-size:12px}
.ed-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ed-sec{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:14px 0 8px}
.ed-f .btn{padding:0 14px;font-size:14px;height:46px}
#hist:empty{display:none}
.hist-t{width:100%;display:flex;align-items:center;gap:8px;border:none;background:none;padding:6px 0;font-weight:700;font-size:14px;color:var(--ink);cursor:pointer;text-align:left}
.hist-t span:first-child{flex:1}.hist-t .cnt{font-size:12px;color:var(--muted);font-weight:600}
.ob-i{display:block;font-size:12px;color:var(--ok);margin-top:4px;min-height:0}
.ver{display:block;font-size:11px;font-weight:600;color:rgba(255,255,255,.7);margin-top:2px;letter-spacing:.02em}
.sm-btn{height:36px;padding:0 12px;font-size:13px;margin-top:8px;box-shadow:none}
.login{max-width:420px;margin:40px auto 0}
.login h2{margin:0 0 4px;font-size:20px}
.login p{margin:0 0 18px;color:var(--muted);font-size:13px}
@media(max-width:480px){.hero p{display:none}.hero h1{font-size:16px}.hero img{height:22px}.hero-in{gap:10px;padding:12px 16px}.hero-in .mode{padding:7px 10px;font-size:12px}}
.toast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,16px);background:var(--ink);color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;z-index:60;opacity:0;transition:opacity .2s ease,transform .22s cubic-bezier(.2,.7,.2,1);pointer-events:none;max-width:90vw;box-shadow:0 10px 30px rgba(16,24,40,.25)}
.toast.show{opacity:1;transform:translate(-50%,0)}

/* ---- Tampilan v2.3 (marun TAKAI): isi dan alur sama ---- */
.band{background:var(--brand);color:#fff;margin:0 -16px;padding:2px 16px 18px;box-shadow:0 0 0 100vmax var(--brand);clip-path:inset(0 -100vmax)}
.idrow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:10px}
.idc{display:block;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);border-radius:14px;padding:8px 12px;min-width:0;cursor:pointer;text-align:left;color:#fff}
.idc small{display:block;font-size:11px;font-weight:600;opacity:.8}
.idc input,.idc b{display:block;width:100%;background:none;border:0;color:#fff;font-weight:700;font-size:15px;padding:0;height:24px;outline:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.idc input::-webkit-calendar-picker-indicator{filter:invert(1);opacity:.8}
.idc.err{border-color:#FFD7D9;background:rgba(255,255,255,.26)}
.idc .ph{opacity:.75;font-weight:600}
.idc.me{cursor:default;display:flex;align-items:center;gap:10px}.idc.me:active{transform:none}
.idc.me .av{flex:none;width:32px;height:32px;border-radius:50%;background:#fff;color:var(--brand);display:grid;place-items:center;font-weight:800;font-size:13px}
.idc.me .nm{min-width:0;flex:1}.idc.me .nm b{height:auto}
.who{display:flex;align-items:center;gap:8px;margin:0 0 10px;color:rgba(255,255,255,.85);font-size:12.5px;font-weight:600}.who b{color:#fff}
.who button,.idc.me button{margin-left:auto;flex:none;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:10px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer}
.band .notice{background:#fff}.band .subs .subrow{background:#fff;color:var(--ink)}
.band .hist-t{color:#fff}.band .hist-t .cnt{color:rgba(255,255,255,.8)}.band #hist{margin-top:10px}
.band .empty{color:rgba(255,255,255,.85)}
.meter{margin-top:14px;background:#fff;color:var(--ink);border-radius:var(--r);padding:12px 14px;box-shadow:var(--shadow)}
.mt-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px}
.mt-top b.v{font-size:18px}
.mt-top .st{font-weight:600;white-space:nowrap}
.mt-bar{height:10px;border-radius:99px;background:var(--line2);display:flex;overflow:hidden;margin:8px 0 6px}
.mt-bar i{display:block;height:100%}
.mt-bar .p{background:var(--brand)}.mt-bar .l{background:#A7D7B9}
.mt-leg{display:flex;gap:14px;font-size:12px;color:var(--muted);flex-wrap:wrap}
.mt-leg span::before{content:"";display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;background:var(--brand)}
.mt-leg span.l::before{background:#A7D7B9}
.okc{color:var(--green)}.wc{color:var(--warn)}
.cchips{display:flex;gap:6px;flex-wrap:wrap}
.cchips button,.qchips button{min-height:40px;padding:0 14px;border-radius:99px;border:1.5px solid var(--line);background:#fff;font-weight:600;font-size:13px;cursor:pointer;color:var(--ink2)}
.cchips button.on{background:var(--brand);border-color:var(--brand);color:#fff}
.seg button.on{background:var(--brand);border-color:var(--brand)}
.mcg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.mcg button{min-height:48px;border-radius:12px;border:1.5px solid var(--line);background:#fff;font-weight:700;font-size:14px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15;padding:4px}
.mcg button small{font-size:10px;font-weight:600;color:var(--green)}
.mcg button small.alt{color:var(--warn)}
.mcg button.on{background:var(--brand);border-color:var(--brand);color:#fff}.mcg button.on small{color:#fff}
.mcg button.more{font-weight:600;font-size:12px;color:var(--brand-d);border-style:dashed}
.pair{background:#fff}
@media(max-width:560px){.pairs{grid-template-columns:1fr}}
.lt-bot{display:flex;align-items:center;gap:8px;margin-top:8px}.lt-bot .in{flex:1;min-width:0;height:42px;font-size:14px}
.ngs{display:grid;grid-template-columns:1fr;gap:8px;margin-top:10px}
@media(min-width:561px){.ngs{grid-template-columns:1fr 1fr}}
.ngr{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border:1px solid var(--line);border-radius:12px;background:#fff}
.ngr.has{border-color:#E7A9AB;background:#FFF9F9}
.ngr .nm{flex:1;min-width:0;font-size:13px;font-weight:600;line-height:1.25}
.ngr .nm small{display:block;font-size:11px;color:var(--muted);font-weight:500}
.stp{display:flex;align-items:center;gap:4px;flex:none}
.stp button{width:38px;height:38px;border-radius:10px;border:1px solid #CBD2DC;background:#fff;font-size:18px;font-weight:600;cursor:pointer;color:var(--ink2);display:grid;place-items:center;padding:0}
.stp button.pl{color:var(--brand)}
.stp input{width:58px;height:38px;border:1.5px solid var(--line);border-radius:10px;text-align:center;font-weight:700;font-variant-numeric:tabular-nums;outline:none;padding:0 4px}
.stp input:focus{border-color:var(--ink)}
.ng-t{border-style:solid;background:#fff}
.lt-row{display:block;padding:12px 0;border-bottom:1px solid var(--line2)}
.lt-top{display:flex;align-items:center;gap:8px}
.lt-top .f{flex:1;min-width:0}
.lt-top .stp input{width:56px}
.tag{display:inline-block;margin-top:5px;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;background:var(--line2);color:var(--ink2)}
.tag.lt{background:#FFEDD5;color:#9A3412}
.lt-rm{margin-top:8px}
.lt-rm .in{height:42px;font-size:14px}
.qchips{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
.qchips .qh{width:100%;font-size:12px;font-weight:600;color:var(--ink2)}
.bar-sum{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.bar-sum small{font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar-sum b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px}
.tile{background:var(--bg);border-radius:12px;padding:10px}
.tile small{display:block;font-size:12px;color:var(--muted)}.tile b{font-size:18px;font-variant-numeric:tabular-nums}
.tile.ok{background:var(--green-soft)}.tile.ok small,.tile.ok b{color:var(--green)}
.tile.w{background:var(--warn-soft)}.tile.w small,.tile.w b{color:var(--warn)}
.plist{border:1px solid var(--line);border-radius:12px;overflow:hidden}
.prow{padding:10px 12px;border-bottom:1px solid var(--line2);font-size:14px}
.prow:last-child{border-bottom:0}
.prow .tp{display:flex;justify-content:space-between;gap:10px}
.prow .in2{font-size:12px;color:var(--muted);margin-top:2px}
.prow .ngl{font-size:12px;color:#9A3412;margin-top:2px}
.prow.lost{background:#FAFBFC;font-size:13px;color:var(--ink2)}
/* leader */
.lband{background:var(--brand);color:#fff;margin:0 -16px;padding:4px 16px 16px;box-shadow:0 0 0 100vmax var(--brand);clip-path:inset(0 -100vmax)}
.lwho{display:flex;align-items:center;gap:10px;font-size:13px;flex-wrap:wrap}
.lwho .in{width:auto;height:38px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.4);color:#fff;font-weight:600;font-size:14px;padding:0 10px}
.lwho .in::-webkit-calendar-picker-indicator{filter:invert(1)}
.ldate{display:inline-flex;align-items:center;gap:4px}.ldate button{width:34px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;font-size:20px;font-weight:700;cursor:pointer}.ldate button:disabled{opacity:.35;cursor:default}
.ldate label{position:relative;display:inline-flex;align-items:center;height:38px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;font-size:14px;cursor:pointer;white-space:nowrap}
.ldate input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
.mcbox{margin-top:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fff;font-size:14px}.mcbox>b{display:block;margin-bottom:6px}.mcr{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;padding:6px 0;border-top:1px solid var(--line)}.mcr .mcn{font-weight:700;min-width:64px}.mcr .mcv{margin-left:auto;font-weight:700}.mcr small{flex-basis:100%;color:var(--muted);font-size:12.5px}.mcr.bad{color:var(--red-d)}.mcr.bad .mcv{color:var(--red-d)}.mcr small.w{color:var(--red-d);font-weight:600}
.lnk2{background:none;border:0;padding:0 4px;color:inherit;font-weight:700;text-decoration:underline;cursor:pointer;font-size:inherit}
.lwho a,.lwho button.lnk{color:#fff;font-weight:700;background:none;border:0;cursor:pointer;font-size:13px;padding:0}
.ltabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:rgba(255,255,255,.14);border-radius:12px;padding:4px;margin-top:12px}
.ltabs button{min-height:42px;border:0;border-radius:9px;background:transparent;color:#fff;font-weight:600;font-size:14px;cursor:pointer}
.ltabs button.on{background:#fff;color:var(--brand);font-weight:800}
.btn.green{background:var(--green);box-shadow:none}.btn.green:hover{background:#14532D}
.btn.soft{background:#FFF7ED;color:#9A3412;border:1px solid #F0B37E;box-shadow:none}
.btn.line{background:#fff;color:var(--ink);border:1px solid #CBD2DC;box-shadow:none}
.btn.grey{background:#E2E6EC;color:#3B4658;box-shadow:none}
.lc{background:#fff;border:1px solid var(--line);border-radius:var(--r);margin-bottom:12px;overflow:hidden;box-shadow:var(--shadow)}
.lc-h{display:flex;align-items:center;gap:10px;padding:14px;cursor:pointer}
.av{flex:none;width:40px;height:40px;border-radius:99px;background:var(--brand-soft);color:var(--brand);font-weight:800;font-size:14px;display:grid;place-items:center}
.lc-h .grow{flex:1;min-width:0}.lc-h .grow b{display:block;font-size:16px}.lc-h .grow small{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bdg{flex:none;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700;background:var(--green-soft);color:var(--green);white-space:nowrap}
.bdg.w{background:#FFEDD5;color:#9A3412}.bdg.no{background:var(--red-soft);color:var(--red-d)}.bdg.e{background:#E0E7FF;color:#3730A3}
.st3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0 14px 12px}
.st3 small{display:block;font-size:12px;color:var(--muted)}.st3 b{font-size:17px;font-variant-numeric:tabular-nums}.st3 b em{font-style:normal;font-size:12px;font-weight:500;color:var(--muted)}
.lerr{margin:0 14px 12px;padding:10px 12px;border-radius:10px;background:var(--red-soft);color:var(--red-d);font-size:13px;border:1px solid #F3B4B4}.lerr b{display:block;margin-bottom:4px;font-size:14px}.lerr li{margin:2px 0 0 16px}
.kvs{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.kv{background:#fff;border:1px solid var(--line2);border-radius:8px;padding:3px 8px;font-size:12.5px;color:var(--ink)}.kv small{color:var(--muted);margin-right:4px;font-size:11px}.kv.bad{background:var(--red-soft);border-color:#F3B4B4;color:var(--red-d);font-weight:700}
.qc{margin-top:10px;padding:10px 12px;border-radius:12px;font-size:13.5px;line-height:1.4}.qc small{display:block;margin-top:3px;font-size:12.5px}.qc.ok{background:#F3F6F9;color:#475467;padding:7px 12px}.qc.w{background:#FEF7C3;color:#7A5300;border:1px solid #F5D565}.qc.bad{background:#FEECEC;color:#8E1116;border:1.5px solid #E5484D}.qc.bad .f{margin-top:10px}.qc.bad .lb{color:#8E1116}.qcu{display:block;margin-top:3px;font-weight:700;color:#B42318}.qcu.ok{color:#15803D}.qcl{margin-top:4px;font-size:12.5px;color:#475467}.qcl.w{color:#9A3412;font-weight:600}
.bdgs{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none}.bdg.qx{background:#FFEDD5;color:#C2410C;border:1px solid #FDBA74}.lqty{margin:0 14px 12px;padding:10px 12px;border-radius:10px;background:#FFF1E6;color:#9A3412;font-size:13px;border:1.5px solid #FB923C}.lqty b{display:block;margin-bottom:4px;font-size:14px}.lqty li{margin:2px 0 0 16px}.kv.qx{background:#FFF1E6;border-color:#FB923C;color:#C2410C;font-weight:700}
.lcek{margin:0 14px 12px;padding:10px 12px;border-radius:10px;background:#FFF4E5;color:#8A4B00;font-size:13px;border:1px solid #F0C080}.lcek b{display:block;margin-bottom:4px;font-size:14px}.lcek li{margin:2px 0 0 16px}.kv.cek{background:#FFF4E5;border-color:#F0C080;color:#8A4B00;font-weight:700}
.lwarn{margin:0 14px 12px;padding:8px 10px;border-radius:10px;background:var(--warn-soft);color:#9A3412;font-size:13px;font-weight:500}
.lc-d{border-top:1px solid var(--line2);background:#FAFBFC}
.lc-d .prow{background:transparent}
.lc .lc-d{display:none}.lc.open .lc-d{display:block}
.lacts{display:flex;gap:8px;padding:12px 14px}
.lacts .btn{height:48px;justify-content:center;padding:0 10px;font-size:15px;flex:1}
.lacts .btn.main{flex:2}
.ldec{padding:0 14px 12px;font-size:12px;color:var(--muted)}
.pantun{margin:14px auto 4px;max-width:340px;padding:14px 16px;border-radius:14px;background:#FFF5F5;border:1px solid #F5C2C4;color:#7A1518;font-size:15px;line-height:1.55;white-space:pre-line;font-style:italic;text-align:center}
.pantun .bloom{font-size:44px;font-style:normal;line-height:1;margin-bottom:8px;display:inline-block;animation:bloom 1.2s ease-out both,sway 3s ease-in-out 1.2s infinite}
.pantun.laki{background:#F0FDF4;border-color:#BBF7D0;color:#14532D;font-style:normal;font-weight:700;font-size:17px}
.pantun .bloom.pray{animation:bloom 1s ease-out both}
.pantun .pjdl{font-style:normal;font-weight:700;font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.75;margin-bottom:6px}
.pantun.tb .ptxt{font-style:normal;font-weight:700;font-size:16px}
.pantun .pjwb{margin-top:10px;font-style:normal;font-weight:600}
.pantun .pbtn{margin-top:12px;font-style:normal;border:1px solid currentColor;background:#fff;color:inherit;border-radius:999px;padding:7px 16px;font-size:14px;font-weight:600;cursor:pointer}
.pantun .psh{margin-top:12px;padding-top:10px;border-top:1px dashed #86EFAC;font-style:normal;font-weight:700}
.pantun.lk{background:#F0FDF4;border-color:#BBF7D0;color:#14532D}
#bungaFx{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:60}
#bungaFx span{position:absolute;top:-40px;animation-name:jatuh;animation-timing-function:linear;animation-fill-mode:forwards}
@keyframes jatuh{0%{transform:translateY(0) rotate(0);opacity:0}10%{opacity:1}100%{transform:translateY(110vh) rotate(540deg);opacity:.2}}
@keyframes bloom{0%{transform:scale(0) rotate(-90deg);opacity:0}70%{transform:scale(1.25) rotate(10deg);opacity:1}100%{transform:scale(1) rotate(0)}}
@keyframes sway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@media (prefers-reduced-motion:reduce){#bungaFx{display:none}.pantun .bloom{animation:none}}
.bulang{margin-top:14px;background:#fff4f4;border:1px solid #f2c4c4;border-radius:14px;padding:12px 14px}
.bulang h3{margin:0 0 8px;font-size:15px;color:#9b1b1f}.bulang h3 span{font-weight:500;color:#64748b}
.bulang .bu{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #f6dede}.bulang .bu:first-of-type{border-top:0}
.bulang .bu small{display:block;color:#64748b;font-size:12px;white-space:normal}.bulang .grow{flex:1;min-width:0}
.missing{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:14px;margin-top:4px}
.missing h3{margin:0 0 10px;font-size:15px}.missing h3 span{color:var(--warn)}
.missing .ch{display:inline-block;margin:0 6px 6px 0;padding:6px 12px;border-radius:99px;background:var(--warn-soft);color:#7C2D12;font-size:13px;border:0;font-family:inherit;cursor:pointer}
.missing .ch.on{outline:2px solid #9b1b1f}.missing .absh{display:block;margin:-6px 0 8px;font-size:12px;color:var(--muted)}
.absp{margin-top:6px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fafafa}.absp b{display:block;font-size:14px;margin-bottom:8px}
.absb{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.absb .btn{flex:1;min-width:70px;padding:8px 0}
.absc{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-size:14px;margin-bottom:6px}
.absl{margin-top:10px}.absl h3 span{color:var(--muted)}.missing .ch.ab{background:#eef2f7;color:#334155;cursor:default}
.lrow{display:flex;gap:10px;margin:14px 0 12px}
.lrow .btn{flex:1;justify-content:center;height:52px}
.lg2{max-width:820px;margin:28px auto 0;display:flex;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 10px 40px rgba(16,24,40,.12)}
.lg2-l{position:relative;overflow:hidden;width:44%;background:linear-gradient(#fff,#f4f5f7);color:var(--ink);display:flex;flex-direction:column;min-height:380px;border-right:1px solid var(--line)}
.lg2-l:before{content:"";position:absolute;z-index:2;left:0;top:0;bottom:0;width:6px;background:var(--brand)}
.lg2-t{position:relative;z-index:1;padding:32px 28px 0}
.lg2-l h2{margin:14px 0 0;font-size:24px;line-height:1.2}.lg2-l h2 em{font-style:normal;color:var(--brand)}
.lg2-l .lg2-bar{display:block;width:48px;height:4px;border-radius:4px;background:var(--brand);margin-top:10px}
.lg2-l p{margin:10px 0 0;font-size:13px;color:var(--muted);max-width:250px}
.lg2-l .k{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.lg2-img{position:relative;margin-top:auto}.lg2-img img{display:block;width:100%;height:auto}
.lg2-img:after{content:"";position:absolute;left:0;right:0;top:0;height:110px;background:linear-gradient(#f4f5f7,rgba(244,245,247,.75) 40%,rgba(244,245,247,0))}
.lg2-r{flex:1;padding:40px 36px}
.lg2-r h3{margin:0;font-size:22px}.lg2-r .s{margin:4px 0 22px;color:var(--muted);font-size:13px}
.lg2-r .pinw{display:flex;align-items:center;border:1.5px solid var(--line);border-radius:12px;padding-right:10px;background:#fff}
.lg2-r .pinw .in{border:0;box-shadow:none}.lg2-r .pinw button{border:0;background:none;font-weight:700;font-size:12px;color:var(--ink2);cursor:pointer}
.lg2-r .ft{margin-top:26px;text-align:center;font-size:11px;color:var(--muted)}
@media(max-width:640px){.lg2{flex-direction:column;margin:0 -16px;border-radius:0;box-shadow:none}.lg2-l{width:auto;min-height:0;border-right:0;border-bottom:1px solid var(--line)}.lg2-t{padding:22px 20px 0}.lg2-img{margin-top:12px;height:150px}.lg2-img img{height:100%;object-fit:cover;object-position:50% 60%}.lg2-r{padding:26px 20px}}
#revOv .sheet-f{display:grid;grid-template-columns:1fr 2fr}#revOv .sheet-f .btn{justify-content:center}
/* motion: cepat, halus, tidak menghalangi input */
.btn,.seg button,.cchips button,.qchips button,.mcg button,.stp button,.ltabs button,.pick,.icon-btn,.add,.idc{transition:background-color .15s ease,border-color .15s ease,color .15s ease,box-shadow .2s ease,transform .15s ease}
.btn:active:not(:disabled),.seg button:active,.cchips button:active,.qchips button:active,.mcg button:active,.stp button:active,.ltabs button:active,.add:active,.idc:active{transform:scale(.97)}
.btn:focus-visible,.pick:focus-visible,.cchips button:focus-visible,.mcg button:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(47,133,90,.18)}
.btn.green:hover{box-shadow:0 8px 20px -6px rgba(22,101,52,.5)}
.stp input,.in{transition:border-color .15s ease,box-shadow .15s ease}
.stp input:focus{box-shadow:0 0 0 4px rgba(22,24,29,.06)}
.err .in,.err .pick,.idc.err{animation:errIn .25s ease}
@keyframes errIn{from{box-shadow:0 0 0 6px rgba(155,27,31,.25)}to{box-shadow:0 0 0 0 rgba(155,27,31,0)}}
.lg2,#done{animation:fadeUp .24s cubic-bezier(.2,.7,.2,1) both}
@keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.lc{transition:box-shadow .2s ease}.lc:hover{box-shadow:0 6px 24px rgba(16,24,40,.08)}
.mt-bar i{transition:width .3s cubic-bezier(.2,.7,.2,1)}
.ngr{transition:border-color .15s ease,background-color .15s ease}
.btn .spin{animation-duration:.7s}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
/* ---- Tampilan v4 (form member, mengikuti mockup): header merah, panel putih, layar terpisah untuk edit part & lost time.
   Field, label, hitungan, dan alur kirim tetap sama ---- */
:root{--r:14px;--rs:12px;--line:#E4E6EB;--bg:#F4F5F7;--shadow:0 1px 2px rgba(16,24,40,.05),0 2px 8px rgba(16,24,40,.04);--blue:#2563EB;--blue-soft:#EEF4FF;--pink:#F2F9F4}
.wrap{padding:0 16px 150px}
.hero{background:var(--brand)}
.hero-in{padding:14px 16px 10px;align-items:center}
.hero .logo{border-radius:10px;padding:6px 8px}
.hero img{height:30px}
.hero h1{font-size:18px}
.hero-r{margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:none}
.hero-in .mode{margin-left:0;padding:5px 10px;font-size:12px;border-radius:9px}
.hlo{display:none;background:none;border:0;color:#fff;padding:2px;cursor:pointer;opacity:.9}
.hlo.on{display:block}
@media(max-width:480px){.hero img{height:26px}.hero h1{font-size:16px}.hero-in{padding:12px 16px 8px}}
/* kartu Tanggal & Nama member di pita merah */
.band{padding:6px 16px 30px}
.idrow{grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:10px}
.idc{display:flex;align-items:center;gap:10px;border-radius:var(--r);padding:10px 12px;min-height:62px;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.22)}
.idc>svg{flex:none;opacity:.95}
.idc .tx{min-width:0;flex:1}
.idc small{font-size:11.5px;opacity:.85}
.idc input,.idc b{font-size:15.5px}
.idc input{min-width:0}
div.idc{cursor:default}div.idc:active{transform:none}
/* panel putih bergaris lengkung di atas pita merah */
.pane{position:relative;margin:-18px -16px 0;padding:14px 16px 0;background:var(--bg);border-radius:22px 22px 0 0}
.pane>.notice:first-child,.pane>#existing:first-child .notice{margin-top:0}
#existing .notice{background:var(--warn-soft);border:1px solid #F7DDBA;margin-top:0;margin-bottom:12px}
#existing .notice.ok{background:var(--ok-soft);border-color:#C9EBDB}
#existing:empty{display:none}
.subs{margin-top:0}
#hist{margin-bottom:12px}
.subrow{background:#fff;border-color:var(--line)}
/* meter 480 menit */
.meter{margin-top:0;border:1px solid var(--line);border-radius:var(--r);padding:14px;box-shadow:var(--shadow)}
.mt-top2{display:flex;align-items:flex-start;gap:12px}
.mt-ic{flex:none;width:40px;height:40px;border-radius:11px;background:#FFF4E5;color:#E58A1F;display:grid;place-items:center}
.mt-ic.ok{background:var(--ok-soft);color:var(--ok)}
.mt-l{flex:1;min-width:0}
.mt-l span{display:block;font-size:14px;font-weight:700}
.mt-l b{font-size:24px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.mt-l b em{font-style:normal;font-size:16px;font-weight:700;color:var(--ink)}
.mt-r{text-align:right;flex:none}
.mt-r small{display:block;font-size:12px;color:var(--muted)}.mt-r small b{color:var(--ink)}
.mt-r .st{display:block;margin-top:8px;font-size:14px;font-weight:800}
.mt-bar{height:10px;margin:12px 0 10px}
.mt-bar .l{background:#F2A7AA}
.mt-leg{gap:6px 14px;font-size:12px;color:var(--ink2)}
.mt-leg span::before{border-radius:3px}
.mt-leg span.s::before{background:#D5D9E0}
.mt-leg b{font-weight:700}
/* judul bagian */
.sec-h{margin:22px 2px 10px}
.sec-h h2{font-size:13px;letter-spacing:.06em;color:var(--ink);font-weight:800}
.sec-h .cnt{font-size:12.5px}
.card{border-radius:var(--r);box-shadow:var(--shadow)}
/* daftar part */
.pcard{background:#fff;border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);margin-bottom:10px;overflow:hidden}
.pcard.invalid{border-color:var(--red)}
.pc-h{display:flex;align-items:center;gap:12px;padding:12px 12px 10px 14px;cursor:pointer;min-height:64px}
.pc-h .badge{width:38px;height:38px;border-radius:10px;font-size:15px}
.pc-h .ttl{flex:1;min-width:0}
.pc-h .ttl b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-h .ttl small{display:block;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.pc-h>svg{flex:none;color:var(--muted)}
.pc-a{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0 12px 12px}
.pc-a button{height:42px;border-radius:11px;border:1px solid var(--line);background:#fff;font-weight:600;font-size:13.5px;color:var(--ink2);display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}
.pc-a button.dl{color:var(--ink2)}.pc-a button.dl svg{color:var(--red)}
.add{height:54px;border-radius:var(--r);background:#fff;border:1.5px dashed #C3C8D1;color:var(--ink);font-size:15.5px}
.add:hover{border-color:var(--brand)}
/* daftar lost time */
.ltl{display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid var(--line2);cursor:pointer}
.ltl:last-of-type{border-bottom:0}
.ltl .tx{flex:1;min-width:0}.ltl .tx b{display:block;font-size:15px}.ltl .tx small{display:block;font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ltl .mn{font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.ltl .mn.no{color:var(--warn)}
.ltl>svg{flex:none;color:var(--muted)}
.ltcard{padding:6px 14px 14px}
.izcard{padding:4px 14px 12px}.izl{border-bottom:0}.izi{font-size:20px}.izh{margin:0;font-size:13px;color:var(--muted)}
.izopt{display:grid;gap:8px}.izopt button{display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:14px;border:1.5px solid var(--line);background:#fff;cursor:pointer;color:var(--ink)}
.izopt button .rd{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid #C3C8D1}.izopt button .tx b{display:block;font-size:15px}.izopt button .tx small{display:block;font-size:12.5px;color:var(--muted)}
.izopt button.on{border-color:var(--brand);background:#F2F9F4}.izopt button.on .rd{border:6px solid var(--brand)}
.izres{margin:4px 0 14px;padding:12px 14px;border-radius:12px;background:var(--line2);font-size:13.5px;color:var(--ink2)}.izres b{display:block;font-size:20px;color:var(--ink);margin:2px 0}.izres small{display:block;font-size:12.5px;color:var(--muted)}
.izres.ok{background:#EAF7EF}.izres.ok b{color:#166534}.izres.bad{background:#FDECEC;color:#9b1b1f}.izr{background:#EEF4FF!important;color:#1e3a8a}.rg-leg .z b{color:#2563eb}
.ltcard .add{margin-top:6px;height:50px}
/* layar penuh edit part / lost time */
.scr{position:fixed;inset:0;z-index:30;background:#fff;display:none;flex-direction:column}
.scr.open{display:flex}
.scr-h{background:var(--brand);color:#fff;display:flex;align-items:center;gap:8px;padding:10px 8px calc(10px);padding-top:calc(10px + env(safe-area-inset-top));flex:none}
.scr-h h2{flex:1;margin:0;font-size:19px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scr-h button{width:44px;height:44px;border:0;background:none;color:#fff;display:grid;place-items:center;cursor:pointer;border-radius:12px}
.scr-h button:active{background:rgba(255,255,255,.15)}
.scr-b{flex:1;overflow:auto;padding:14px 16px 24px;max-width:760px;width:100%;margin:0 auto;-webkit-overflow-scrolling:touch}
.scr-f{flex:none;padding:12px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:#fff}
.scr-f .btn{width:100%;justify-content:center;max-width:728px;margin:0 auto;display:flex}
.scr .lb{font-size:14px;font-weight:700;color:var(--ink);margin-bottom:8px}
.scr .lb small{font-weight:500;color:var(--muted)}
.ltb>.f+.f,.scr .gap{margin-top:16px}
.pair .grid.g2{align-items:end}
.idc input::-webkit-calendar-picker-indicator{display:none}
.idrow{grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:8px}.idc{padding:10px;gap:8px}.idc>svg{width:22px;height:22px}.idc input{font-size:14.5px;letter-spacing:-.01em}
#existing{margin-bottom:12px}#existing .notice{margin-bottom:10px}
/* kategori: 2 kolom, centang di yang dipilih */
.cchips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cchips button{min-height:46px;border-radius:12px;padding:6px 12px;font-size:14px;font-weight:600;color:var(--ink);display:flex;align-items:center;gap:8px;text-align:left;line-height:1.2}
.cchips button.on{background:var(--pink);border-color:var(--brand);color:var(--brand-d);box-shadow:none}
.cchips button .ck{flex:none;width:20px;height:20px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center}
.in,.pick{height:50px;border-radius:var(--rs);font-size:15.5px}
.pick:disabled{background:#F1F3F6}
.in:focus,.pick:focus{border-color:var(--brand);box-shadow:0 0 0 3px rgba(47,133,90,.12)}
.seg button{height:44px;border-radius:11px}
.mcg button{min-height:52px}
.sub{margin:20px 0 10px;font-size:14px;color:var(--ink);font-weight:800}
.sub::after{display:none}
.pairs{grid-template-columns:1fr 1fr;gap:10px}
.pair{border:1px solid #F5D3D4;background:var(--pink);border-radius:var(--rs);padding:12px 10px}
.pair .ph{font-size:15px;font-weight:800;color:var(--brand-d);justify-content:flex-start;gap:7px;align-items:center;margin-bottom:10px}
.pair.ot{background:var(--blue-soft);border-color:#D6E3FD}.pair.ot .ph{color:var(--blue)}
.pair .grid.g2{gap:6px}
.pair .lb{font-size:12.5px;font-weight:500;color:var(--ink2);margin-bottom:5px;font-weight:600}
.pair .in{height:46px;padding:0 10px;background:#fff}
.ng-t{min-height:54px;border-radius:var(--rs);border:1px solid var(--line);background:#fff;font-size:15px;font-weight:700;margin-top:16px}
.ngr{border-radius:var(--rs);min-height:54px}
.stp button{width:42px;height:42px;border-radius:11px}
.stp input{height:42px;width:60px;font-size:16px}
/* lost time editor */
.dur{display:grid;grid-template-columns:52px minmax(0,1fr) 64px 52px;gap:8px;align-items:center}
.dur button{height:52px;border-radius:12px;border:1.5px solid var(--line);background:#fff;font-size:24px;font-weight:500;color:var(--ink2);cursor:pointer}
.dur button.pl{color:var(--brand)}
.dur input{height:52px;border:1.5px solid var(--line);border-radius:12px;text-align:center;font-size:20px;font-weight:700;outline:none;width:100%;font-variant-numeric:tabular-nums}
.dur input:focus{border-color:var(--brand)}
.dur span{height:52px;border-radius:12px;background:var(--line2);display:grid;place-items:center;font-weight:600;color:var(--ink2)}
.scr textarea.in{min-height:90px}
.qchips{margin-top:0}
.qchips button{min-height:44px;border-radius:99px;padding:0 16px;font-size:14px;color:var(--ink);font-weight:500}
.qchips button.on{background:var(--pink);border-color:var(--brand);color:var(--brand-d);font-weight:700}
.scr .notice{margin:0 0 16px;border:1px solid #F7DDBA}
.scr .notice.ok{border-color:#C9EBDB}
/* bar bawah */
.bar{box-shadow:0 -6px 20px rgba(16,24,40,.06)}
.bar-in{padding:10px 16px calc(10px + env(safe-area-inset-bottom))}
.btn{height:52px;border-radius:14px;font-size:15.5px}
@media(max-width:380px){.btn{padding:0 14px;font-size:14.5px}.bar-sum b{font-size:13px}.mt-l b{font-size:21px}.pc-a button{font-size:12.5px;gap:5px}.pair{padding:10px 8px}.pair .in{padding:0 8px}}
@media(min-width:640px){.cchips{grid-template-columns:repeat(3,minmax(0,1fr))}}
/* ---- Tampilan v4.1 (gabungan desain A + C): header gelap dengan sisa menit besar, kartu part bersih,
   editor muncul dari bawah, tombol kirim terisi sampai 480 menit. Hanya tampilan; logika tetap ---- */
body.mem{--dk:#1C1D22;--dk2:#2A2B31;--dk3:#3A3B44;--soft:#C7C8D0}
body.mem .hero{background:var(--dk)}
body.mem .hero .accent{display:none}
body.mem .hero .logo{background:none;padding:0;border-radius:0}
body.mem .hero img{height:40px}
@media(max-width:480px){body.mem .hero img{height:34px}}
body.mem .hero p{color:var(--soft)}
body.mem .hero .ver{color:#9A9CA8}
body.mem .band{background:var(--dk);box-shadow:0 0 0 100vmax var(--dk);padding:4px 16px 34px}
body.mem .idc{background:var(--dk2);border:1px solid var(--dk3);color:#fff}
body.mem .idc>svg{color:#A7D7B9}
body.mem .idc small{color:var(--soft);opacity:1}
body.mem .band .meter{background:none;border:0;box-shadow:none;padding:18px 2px 0;color:#fff}
.hm{display:flex;align-items:flex-end;gap:12px}
.hm-l{flex:1;min-width:0}
.hm-l small{display:block;font-size:13.5px;color:var(--soft)}
.hm-n{display:flex;align-items:baseline;gap:8px;margin-top:2px}
.hm-n b{font-size:44px;line-height:1.05;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;transition:color .3s}
.hm-n span{font-size:16px;font-weight:600;color:var(--soft)}
.hm-n b.ok{color:#4ADE80}.hm-n b.ov{color:#FBBF24}
.hm-r{flex:none;text-align:right;font-size:13px;color:var(--soft);padding-bottom:6px}
.hm-r b{font-size:18px;color:#fff;font-variant-numeric:tabular-nums}
.hm-bar{height:12px;border-radius:99px;background:var(--dk3);display:flex;gap:2px;overflow:hidden;margin:14px 0 9px}
.hm-bar i{display:block;height:100%;width:0;transition:width .7s cubic-bezier(.2,.8,.2,1)}
.hm-bar .p{background:#38A169}.hm-bar .l{background:#A7D7B9}
.hm-leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:var(--soft)}
.hm-leg b{color:#fff;font-weight:700}
.hm-leg span::before{content:"";display:inline-block;width:8px;height:8px;border-radius:3px;margin-right:6px;background:#38A169}
.hm-leg span.l::before{background:#A7D7B9}.hm-leg span.o::before{background:#60A5FA}
body.mem .band .notice{color:var(--ink)}
/* kartu part ala desain A */
body.mem .pcard{border:0;border-radius:18px;box-shadow:0 1px 2px rgba(20,20,30,.04),0 6px 18px rgba(20,20,30,.06);transition:box-shadow .2s ease,transform .15s ease}
body.mem .pcard.invalid{box-shadow:0 0 0 1.5px var(--red),0 6px 18px rgba(20,20,30,.06)}
body.mem .pc-h .badge{width:42px;height:42px;border-radius:12px;background:#E1F0E6;color:var(--brand);font-size:16px}
.pc-h .pm{flex:none;text-align:right;line-height:1.15}
.pc-h .pm b{display:block;font-size:16px;font-weight:800;font-variant-numeric:tabular-nums}
.pc-h .pm small{font-size:12px;color:var(--muted)}
body.mem .pc-a{padding:0 12px 12px}
body.mem .pc-a button{height:42px;border:0;background:#F5F6F8;border-radius:12px}
body.mem .add{border-color:#A7D7B9;background:#F8FCF9;color:var(--brand);border-radius:18px}
body.mem .card{border:0;border-radius:18px}
/* editor muncul dari bawah (bottom sheet) */
body.mem .scr{background:rgba(15,15,20,.45);align-items:flex-end;justify-content:center}
body.mem .scr.open{animation:shFade .22s ease both}
.scr-p{width:100%;max-width:760px;max-height:94vh;max-height:94dvh;background:#fff;border-radius:24px 24px 0 0;display:flex;flex-direction:column;overflow:hidden;animation:shUp .34s cubic-bezier(.2,.9,.25,1) both;box-shadow:0 -10px 40px rgba(0,0,0,.18)}
.scr-p::before{content:"";display:block;width:42px;height:5px;border-radius:3px;background:#DCDCE3;margin:8px auto 0;flex:none}
body.mem .scr-h{background:#fff;color:var(--ink);padding:4px 8px 6px;border-bottom:1px solid var(--line2)}
body.mem .scr-h button{color:var(--ink2)}
body.mem .scr-h button:active{background:var(--line2)}
body.mem .scr-h #scrDel{color:var(--red)}
@keyframes shUp{from{transform:translateY(100%)}to{transform:none}}
@keyframes shFade{from{background:rgba(15,15,20,0)}to{background:rgba(15,15,20,.45)}}
/* tombol kirim terisi sampai 480 */
body.mem #btnSend{position:relative;overflow:hidden;isolation:isolate;background:var(--dk2);box-shadow:0 8px 20px rgba(20,20,30,.2)}
#sFill{position:absolute;left:0;top:0;bottom:0;width:0;background:#2F855A;z-index:-1;transition:width .6s cubic-bezier(.2,.8,.2,1),background .3s}
#sFill.ok{background:#15803D}
#sFill.ok::after{content:"";position:absolute;top:0;bottom:0;width:40%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.28),rgba(255,255,255,0));animation:shine 2.4s 1s ease-in-out infinite}
#sFill.ov{background:#B45309}
@keyframes shine{from{transform:translateX(-120%)}to{transform:translateX(320%)}}
/* animasi masuk (sekali saat halaman dibuka) */
.first .pcard,.first .add,.first .card,.first .sec-h{animation:riseIn .45s cubic-bezier(.2,.8,.2,1) both}
.first .pcard:nth-of-type(2){animation-delay:.06s}.first .pcard:nth-of-type(3){animation-delay:.12s}.first .pcard:nth-of-type(n+4){animation-delay:.18s}
@keyframes riseIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.done .ck svg path{stroke-dasharray:30;stroke-dashoffset:30;animation:ckDraw .45s .25s ease-out forwards}
@keyframes ckDraw{to{stroke-dashoffset:0}}
body.mem .done .ck{width:96px;height:96px;animation:pop .5s cubic-bezier(.2,.9,.3,1.2) both}
@media(max-width:380px){.hm-n b{font-size:38px}.pc-h .pm b{font-size:15px}}
@media(prefers-reduced-motion:reduce){#sFill.ok::after{display:none}}
/* ---- Tipografi v4.7 (mengikuti desain C): skala huruf sederhana 12/13/14/15/16/20, berat 500-800 ---- */
body.mem{font-size:15px;line-height:1.45;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;letter-spacing:0}
body.mem .hero h1{font-size:18px;font-weight:800;letter-spacing:-.01em}
body.mem .hero .ver{font-size:12px;font-weight:500}
body.mem .idc small{font-size:12px;font-weight:500}
body.mem .idc input,body.mem .idc b{font-size:16px;font-weight:700;letter-spacing:0}
body.mem .hm-l small{font-size:14px;font-weight:500}
body.mem .hm-n b{font-size:40px;font-weight:800;letter-spacing:-.02em}
body.mem .hm-n span{font-size:16px;font-weight:600}
body.mem .hm-r{font-size:13px}body.mem .hm-r b{font-size:16px;font-weight:700}
body.mem .hm-leg{font-size:12px}
body.mem .sec-h h2{font-size:13px;font-weight:700;letter-spacing:.06em;color:#5F6170}
body.mem .sec-h .cnt{font-size:13px;font-weight:500}
body.mem .pc-h .ttl b{font-size:15px;font-weight:700;letter-spacing:0}
body.mem .pc-h .ttl small{font-size:13px;font-weight:500}
body.mem .pc-h .badge{font-size:15px;font-weight:800}
body.mem .pc-h .pm b{font-size:16px;font-weight:800}body.mem .pc-h .pm small{font-size:12px}
body.mem .pc-a button{font-size:13px;font-weight:600}
body.mem .add{font-size:15px;font-weight:700}
body.mem .ltl .tx b{font-size:15px;font-weight:700}body.mem .ltl .tx small{font-size:13px}
body.mem .ltl .mn{font-size:15px;font-weight:800}
body.mem .notice{font-size:14px;line-height:1.5}
body.mem .subrow{font-size:14px}
body.mem .bar-sum small{font-size:12px;font-weight:500}body.mem .bar-sum b{font-size:14px;font-weight:700}
body.mem .btn{font-size:15px;font-weight:700;letter-spacing:0}
body.mem .scr-h h2{font-size:18px;font-weight:800;letter-spacing:-.01em}
body.mem .scr .lb{font-size:14px;font-weight:700}
body.mem .lb{font-size:13px;font-weight:600}
body.mem .pair .lb{font-size:12px;font-weight:600}
body.mem .pair .ph{font-size:15px;font-weight:700}
body.mem .in,body.mem .pick{font-size:16px;font-weight:500}
body.mem .cchips button{font-size:14px;font-weight:600}
body.mem .qchips button{font-size:14px;font-weight:600}
body.mem .dur input{font-size:20px;font-weight:700}
body.mem .hint,body.mem small.ob-i{font-size:13px}
body.mem .done h2{font-size:22px;font-weight:800}body.mem .done p{font-size:15px}
@media(max-width:380px){body.mem .hm-n b{font-size:36px}body.mem .hero h1{font-size:17px}}
/* ---- v4.8: gaya desain A (putih + merah): header putih, logo merah, cincin waktu kerja, tanpa biru ---- */
body.mem .hero{background:#fff;color:var(--ink);border-bottom:1px solid #ECECF1}
body.mem .hero h1{color:var(--ink)}
body.mem .hero p,body.mem .hero .ver{color:var(--muted)}
body.mem .hlo{color:var(--ink2)}
body.mem .hero-in .mode{color:var(--brand);border-color:#CDE6D6}
body.mem .hero img{height:34px}
body.mem .band{background:#fff;box-shadow:0 0 0 100vmax #fff;padding:12px 16px 30px;color:var(--ink)}
body.mem .idc{background:#fff;border:1px solid #E5E6EB;color:var(--ink);box-shadow:0 1px 2px rgba(20,20,30,.04)}
body.mem .idc>svg{color:var(--brand)}
body.mem .idc small{color:var(--muted)}
body.mem .idc input,body.mem .idc b,body.mem .band .idc input,body.mem .band .idc b{color:var(--ink);-webkit-text-fill-color:var(--ink)}
body.mem .idc b.ph{color:var(--muted);-webkit-text-fill-color:var(--muted)}
body.mem .pane{padding-top:16px}
body.mem .pane .meter{background:#fff;border:0;border-radius:22px;padding:18px;box-shadow:0 1px 2px rgba(20,20,30,.04),0 8px 24px rgba(20,20,30,.06);margin-bottom:14px}
.rg{display:flex;align-items:center;gap:18px}
.rg-c{position:relative;width:116px;height:116px;flex:none}
.rg-c svg{width:116px;height:116px;display:block}
.rg-c circle{fill:none;stroke-width:12}
.rg-t{stroke:#F3E6E7}
.rg-p{stroke:#2F855A;stroke-linecap:round;transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)}
.rg-l{stroke:#A7D7B9;stroke-linecap:round;transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)}
.rg-n{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.rg-n b{font-size:28px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.rg-n small{font-size:12px;color:var(--muted);margin-top:5px;font-weight:500}
.rg-i{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.rg-i>small{font-size:13px;font-weight:600;color:var(--muted)}
.rg-i>b{font-size:20px;font-weight:800;letter-spacing:-.01em;color:var(--muted);display:flex;align-items:center;gap:6px}
.rg-i>b.kr{color:var(--brand)}.rg-i>b.ok{color:var(--green)}.rg-i>b.lb2{color:var(--brand-d)}
.rg-i>b svg{width:20px;height:20px}
.rg-leg{display:flex;flex-direction:column;gap:3px;font-size:13px;color:var(--ink2)}
.rg-leg b{color:var(--ink);font-weight:700}
.rg-leg span::before{content:"";display:inline-block;width:8px;height:8px;border-radius:4px;background:#2F855A;margin-right:8px}
.rg-leg span.l::before{background:#EBA5AA}.rg-leg span.o::before{background:#8A909C}
@media(max-width:370px){.rg{gap:12px}.rg-c,.rg-c svg{width:100px;height:100px}.rg-n b{font-size:24px}.rg-i>b{font-size:17px}}
/* lembur: tanpa biru, abu netral */
body.mem .pair.ot{background:#F6F6F8;border-color:#E5E6EB}
body.mem .pair.ot .ph{color:var(--ink)}
/* tombol kirim merah, progres 480 sebagai garis putih di dasar tombol */
body.mem #btnSend{background:#2F855A;box-shadow:0 8px 20px rgba(47,133,90,.25)}
#sFill,#sFill.ok,#sFill.ov{top:auto;bottom:0;height:4px;z-index:1;background:rgba(255,255,255,.55)}
#sFill.ok{background:#fff}
#sFill.ok::after{display:none}
/* ---- pop-up konfirmasi ---- */
.dlg{position:fixed;inset:0;z-index:60;background:rgba(15,15,20,.45);display:flex;align-items:center;justify-content:center;padding:20px;animation:dlgBg .2s ease both;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.dlg-c{width:100%;max-width:360px;background:#fff;border-radius:22px;padding:22px 20px 18px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.25);animation:dlgIn .28s cubic-bezier(.2,.9,.3,1.15) both}
.dlg.out{animation:dlgBgOut .18s ease both}.dlg.out .dlg-c{animation:dlgOut .18s ease both}
.dlg-i{width:56px;height:56px;border-radius:18px;margin:0 auto 12px;display:grid;place-items:center;background:#F5F6F8;color:var(--ink2)}
.dlg-i.dg{background:#FBEAEB;color:#B5121B}.dlg-i.okk{background:#E8F6EE;color:#15803D}
.dlg-c h3{margin:0;font-size:18px;font-weight:800;color:var(--ink);letter-spacing:-.01em}
.dlg-c p{margin:6px 0 0;font-size:14px;color:var(--ink2);line-height:1.5}
.dlg-f{display:block;text-align:left;margin-top:14px}
.dlg-f span{display:block;font-size:13px;font-weight:600;color:var(--ink2);margin-bottom:6px}
.dlg-f textarea{width:100%;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;resize:none;outline:none}
.dlg-f textarea:focus{border-color:#2F855A;box-shadow:0 0 0 3px rgba(47,133,90,.12)}
.dlg-f small{display:block;color:#B5121B;font-size:12px;font-weight:600;min-height:16px;margin-top:4px}
.dlg-b{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
.dlg-b button{height:48px;border-radius:14px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;transition:transform .12s ease,background .2s}
.dlg-b button:active{transform:scale(.97)}
.dlg-x{border:1.5px solid var(--line);background:#fff;color:var(--ink)}
.dlg-ok{border:0;background:#15803D;color:#fff;box-shadow:0 8px 18px rgba(21,128,61,.22)}
.dlg-ok.dg{background:#B5121B;box-shadow:0 8px 18px rgba(181,18,27,.25)}
@keyframes dlgBg{from{background:rgba(15,15,20,0)}to{background:rgba(15,15,20,.45)}}
@keyframes dlgBgOut{to{background:rgba(15,15,20,0)}}
@keyframes dlgIn{from{opacity:0;transform:translateY(12px) scale(.94)}to{opacity:1;transform:none}}
@keyframes dlgOut{to{opacity:0;transform:scale(.96)}}
/* v5.1 desain (25 Okt): kartu waktu kerja merah, kategori berwarna dengan ikon, kotak lembur biru */
body.mem .pane .meter{background:linear-gradient(135deg,#38A169 0%,#1C4532 100%);color:#fff;box-shadow:0 10px 24px -10px rgba(47,133,90,.6)}
.meter .rg-t{stroke:rgba(255,255,255,.2)}
.meter .rg-p{stroke:#fff}
.meter .rg-l{stroke:rgba(255,255,255,.5)}
body.mem .pane .meter .rg-n b{color:#fff}
body.mem .pane .meter .rg-n small,body.mem .pane .meter .rg-i>small{color:rgba(255,255,255,.85)}
body.mem .pane .meter .rg-i>b,body.mem .pane .meter .rg-i>b.kr,body.mem .pane .meter .rg-i>b.ok,body.mem .pane .meter .rg-i>b.lb2{color:#fff}
body.mem .pane .meter .rg-leg{background:rgba(255,255,255,.13);border-radius:12px;padding:8px 12px;gap:4px;color:#fff}
body.mem .pane .meter .rg-leg b{color:#fff}
body.mem .pane .meter .rg-leg span::before{background:#fff;width:10px;height:10px;border-radius:5px}
body.mem .pane .meter .rg-leg span.l::before{background:rgba(255,255,255,.55)}
body.mem .pane .meter .rg-leg span.o::before{background:#FCD34D}
.cchips button.cc{min-height:62px;background:var(--cb);border:1.5px solid var(--cb);color:var(--ink);gap:10px;padding:8px 12px;font-weight:500}
.cchips button.cc .ci{flex:none;width:30px;height:30px;display:grid;place-items:center;color:var(--c)}
.cchips button.cc .ci svg{width:26px;height:26px}
.cchips button.cc.on{border-color:var(--c);color:var(--c);font-weight:600;box-shadow:0 0 0 1px var(--c) inset}
body.mem .pair.ot{background:var(--blue-soft);border-color:#D6E3FD}
body.mem .pair.ot .ph{color:var(--blue)}
/* header merah gelap, logo putih-merah, tombol Leader putih, tanggal & nama dalam satu kartu putih */
body.mem .hero{background:linear-gradient(90deg,#0F2A1C 0%,#1E4D33 45%,#2F855A 100%);color:#fff;border-bottom:0}
body.mem .hero img{content:url(/logo-tki-form-dark.png)}
body.mem .hero h1{color:#fff}
body.mem .hero p,body.mem .hero .ver{color:rgba(255,255,255,.72)}
body.mem .hero-in .mode{background:#fff;color:var(--brand);border:0;border-radius:14px;padding:8px 18px;font-size:14px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.18)}
body.mem .hlo{color:rgba(255,255,255,.65)}
body.mem .band{background:linear-gradient(90deg,#0F2A1C 0%,#1E4D33 45%,#2F855A 100%) top/100% 44px no-repeat,#F4F5F7;box-shadow:none;clip-path:none;padding:4px 16px 24px}
body.mem .idrow{background:#fff;border-radius:20px;padding:6px;gap:0;box-shadow:0 8px 24px -10px rgba(20,20,30,.25)}
body.mem .idc{border:0;box-shadow:none;background:transparent}
body.mem .hero{border:0!important;box-shadow:none!important}
body.mem .hero p{display:none}
body.mem .band{margin-top:-1px;border:0}
/* v5.2 tipografi (25 Okt): hierarki ukuran/ketebalan huruf dirapikan; hanya visual */
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body.mem{font-size:15px}
body.mem .hero h1#hTitle{font-size:20px;font-weight:600;letter-spacing:-.01em;line-height:1.25}
body.mem .hero .ver{font-size:12px;font-weight:500}
body.mem .idc small{font-size:13px;font-weight:500;line-height:1.3}
body.mem .idc input,body.mem .idc b{font-size:16px;font-weight:600;line-height:1.3}
body.mem .rg-n b#rgTot{font-size:32px;font-weight:700;letter-spacing:-.02em;line-height:1}
body.mem .rg-n small{font-size:13px;font-weight:500;line-height:1.2;margin-top:2px}
body.mem .rg-i small{font-size:14px;font-weight:500;line-height:1.35}
body.mem .rg-i b#rgSt{font-size:24px;font-weight:700;line-height:1.2;letter-spacing:-.01em}
body.mem .rg-leg,body.mem .rg-leg span{font-size:14px;font-weight:400;line-height:1.5}
body.mem .rg-leg b{font-size:14px;font-weight:600}
body.mem .notice,body.mem .notice div{font-size:14px;line-height:1.5}
body.mem .subrow .grow,body.mem .subrow .grow span{font-size:15px;line-height:1.4}
body.mem .subrow .grow b{font-size:15px;font-weight:600}
body.mem .subrow .pill{font-size:12px;font-weight:600}
body.mem .hist-t span:first-child{font-size:16px;font-weight:600}
body.mem .hist-t .cnt,body.mem .sec-h .cnt{font-size:13px;font-weight:500}
body.mem .sec-h h2{font-size:16px;font-weight:600;text-transform:none;letter-spacing:0;line-height:1.3;color:var(--ink)}
body.mem .pcard .badge{font-size:15px;font-weight:700}
body.mem .pcard .ttl b{font-size:16px;font-weight:600;line-height:1.35}
body.mem .pcard .ttl b span{font-size:15px;font-weight:500}
body.mem .pcard .ttl small{font-size:13px;font-weight:400;line-height:1.45}
body.mem .pcard .pm b{font-size:18px;font-weight:700;line-height:1.15}
body.mem .pcard .pm small{font-size:12px;font-weight:400;line-height:1.2}
body.mem .pc-a button{font-size:14px;font-weight:500}
body.mem button.add{font-size:16px;font-weight:600}
body.mem .card p.hint,body.mem .opcard p.hint{font-size:13px!important;line-height:1.5}
body.mem .f .lb,body.mem .card .f span.lb{font-size:14px!important;font-weight:600;line-height:1.35}
body.mem .in,body.mem .pick span{font-size:16px;font-weight:400}
body.mem .ltl .tx b{font-size:16px;font-weight:600}
body.mem .ltl .tx small{font-size:13px;font-weight:400}
body.mem .ltl .mn{font-size:16px;font-weight:700}
body.mem .sm-btn{font-size:15px;font-weight:600}
body.mem .bar-sum small#sSum{font-size:13px;font-weight:500;line-height:1.35}
body.mem .bar-sum b#sSt{font-size:15px;font-weight:600;line-height:1.35}
body.mem #btnSend{font-size:16px;font-weight:600}
body.mem .toast{font-size:14px;line-height:1.45}
body.mem .scr-h h2{font-size:20px;font-weight:600;letter-spacing:-.01em;line-height:1.25}
body.mem .cchips button.cc{font-size:15px;font-weight:500;line-height:1.25}
body.mem .cchips button.cc.on{font-weight:600}
body.mem .sub{font-size:16px;font-weight:600;line-height:1.3}
body.mem .pair .ph{font-size:15px;font-weight:600;line-height:1.3}
body.mem .pair .f .lb,body.mem .pair .f span.lb{font-size:13px!important;font-weight:500;line-height:1.3;white-space:nowrap}
body.mem .ob-i{font-size:13px}
body.mem .f .lb small{font-size:13px;font-weight:400}
body.mem .ng-t span{font-size:16px;font-weight:600}
body.mem .ng-t span span{font-size:15px;font-weight:400}
body.mem .ng-t .tot{font-size:13px;font-weight:600}
body.mem .ngr .nm{font-size:14px;font-weight:500;line-height:1.3}
body.mem .stp input{font-size:16px;font-weight:600}
body.mem .scr-f .btn{font-size:16px;font-weight:600}
/* v5.3 (25 Okt): header halaman leader disamakan dengan form member (merah gelap, logo putih) */
body.ldr{overflow-x:hidden}
body.ldr .hero{background:linear-gradient(90deg,#0F2A1C 0%,#1E4D33 45%,#2F855A 100%);border:0;box-shadow:none}
body.ldr .hero .logo{background:none;padding:0;border-radius:0}
body.ldr .hero img{content:url(/logo-tki-form-dark.png);height:36px}
@media(max-width:480px){body.ldr .hero img{height:32px}}
body.ldr .hero h1{font-size:20px;font-weight:600;letter-spacing:-.01em}
body.ldr .hero p{color:rgba(255,255,255,.72)}
body.ldr .hero .ver{color:rgba(255,255,255,.6)}
body.ldr .lband{position:relative;background:none;box-shadow:none;clip-path:none;isolation:isolate}
body.ldr .lband::before{content:"";position:absolute;top:0;bottom:0;left:50%;width:100vw;transform:translateX(-50%);background:linear-gradient(90deg,#0F2A1C 0%,#1E4D33 45%,#2F855A 100%);z-index:-1}
/* ---- v6.2: karakter & level member di header, tips harian ---- */
.avw{display:none;align-items:center;gap:9px;margin-left:auto;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:5px 9px 5px 5px;cursor:pointer;color:#fff;font:inherit;text-align:left;flex:none;max-width:52%}
.avw.on{display:flex}.avw+.hero-r{margin-left:6px}
.av{position:relative;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:21px;flex:none;background:#fff;box-shadow:0 0 0 2.5px var(--lvc,#cbd5e1)}
.av .cr{position:absolute;top:-11px;right:-6px;font-size:14px;transform:rotate(18deg)}
.avt{line-height:1.15;min-width:0}.avt b{font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.avt span{font-size:10.5px;opacity:.85;white-space:nowrap}
.avbar{height:5px;width:76px;background:rgba(255,255,255,.25);border-radius:4px;margin-top:3px;overflow:hidden}.avbar i{display:block;height:100%;background:#ffd34d;border-radius:4px}
.lv1{--lvc:#cbd5e1}.lv2{--lvc:#4ade80}.lv3{--lvc:#60a5fa}.lv4{--lvc:#c084fc}.lv5{--lvc:#fbbf24}
.tipd{margin:0 0 14px;border-radius:16px;padding:12px 14px;display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid #f1d3d3;box-shadow:var(--shadow)}
.tipd .ic{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;font-size:22px;background:#fde8e8}
.tipd.k3{border-color:#f3e2b8}.tipd.k3 .ic{background:#fff4d6}
.tipd h4{margin:0;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#2F855A}.tipd.k3 h4{color:#a86400}
.tipd p{margin:3px 0 0;font-size:14px;line-height:1.4;color:#222}
.lvs{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;z-index:90}
.lvp{background:#fff;width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 24px;animation:lvup .22s ease}
@keyframes lvup{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.lvp h3{margin:0 0 4px;font-size:17px}.lvp .lvnote{margin:0 0 14px;color:#666;font-size:13px;font-weight:400;line-height:1.45}
.lvhd{display:flex;gap:14px;align-items:center;margin-bottom:12px}.lvhd .av{width:58px;height:58px;font-size:34px;box-shadow:0 0 0 4px var(--lvc,#cbd5e1)}.lvhd .av .cr{font-size:20px;top:-15px;right:-8px}
.lvhd b{font-size:17px;display:block}.lvhd small{color:#666;font-size:13px}
.lvbar{height:8px;background:#f1f1f3;border-radius:6px;overflow:hidden;margin:6px 0 4px}.lvbar i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#fbbf24);border-radius:6px}
.lvk{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:#fff7ed;color:#9a3412;font-size:13px;line-height:1.45}
.lvk.ok{background:#ecfdf5;color:#065f46}
.lvst{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.lvst div{background:#f7f7f9;border-radius:12px;padding:8px;text-align:center}.lvst b{display:block;font-size:16px}.lvst small{font-size:11px;color:#666}
.lvt{margin-top:14px;border-top:1px solid #eee;padding-top:10px}.lvt h4{margin:0 0 6px;font-size:14px}
.lvt div{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:5px 0;color:#333;border-bottom:1px dashed #eee}.lvt div.on{font-weight:700;color:#2F855A}.lvt div span:last-child{color:#666;text-align:right}
.chg{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}.chg button{border:2px solid #eee;border-radius:14px;padding:8px 2px;text-align:center;font-size:30px;background:#fff;cursor:pointer;font-family:inherit}
.chg button small{display:block;font-size:11px;color:#555;margin-top:2px}.chg button.on{border-color:#2F855A;background:#F2F9F4}
.lvbtn{margin-top:14px;width:100%;border:0;border-radius:14px;padding:13px;background:#2F855A;color:#fff;font-size:16px;font-weight:600;font-family:inherit;cursor:pointer}.lvbtn.gh{background:#f3f4f6;color:#222}
.lvcel{text-align:center;padding:8px 0 4px}.lvcel .big{font-size:64px;animation:lvpop .6s ease}.lvcel h3{margin:6px 0 4px;font-size:20px}
@keyframes lvpop{0%{transform:scale(.3)}70%{transform:scale(1.15)}100%{transform:scale(1)}}
@media(max-width:380px){.avbar{width:60px}.avt span{display:none}}
/* ---- v6.4: ulang tahun ---- */
.telat{margin:14px 0 0;background:#fff4e5;border:2px solid #f0a020;border-radius:12px;padding:10px 14px}.telat b{display:block;color:#8a4b00;font-size:15px}.telat small{display:block;color:#6b4a1a;font-size:13px;margin-top:2px}
.telat2{margin:18px 0 0;font-weight:700;font-size:14px;color:#555}
.tolakc{display:flex;gap:12px;align-items:flex-start;background:#fdecec;border:2px solid #d64545;border-radius:14px;padding:12px 14px;margin:0 0 12px;animation:tkp 1.6s ease-in-out 2}
@keyframes tkp{50%{box-shadow:0 0 0 6px rgba(214,69,69,.18)}}
.tolakc .tk{font-size:26px;line-height:1}.tolakc .tt{flex:1;min-width:0}.tolakc .tt b{display:block;color:#9b1b1f;font-size:15px}
.tolakc .tt small{display:block;font-size:13px;color:#5b2121;margin-top:2px}
.tolakc .tbtn{margin-top:8px;border:0;border-radius:10px;padding:9px 14px;background:#9b1b1f;color:#fff;font-weight:700;font-size:14px;cursor:pointer}
.notifc{display:flex;align-items:center;gap:12px;background:#fff7e6;border:1px solid #f3d38a;border-radius:14px;padding:12px 14px;margin:0 0 12px}
.notifc.ok{background:#ecf8ef;border-color:#a8dcb5}
.notifc .nk{font-size:26px;line-height:1}
.notifc .nt{flex:1;min-width:0}.notifc .nt b{display:block;font-size:15px}.notifc .nt small{display:block;font-size:13px;color:var(--muted);margin-top:2px}
.notifc .nb{display:flex;flex-direction:column;gap:6px}
.notifc .nb button{border:0;border-radius:10px;padding:8px 12px;font-size:14px;font-weight:600;cursor:pointer}
.notifc .ya{background:#9b1b1f;color:#fff}.notifc .no{background:transparent;color:var(--muted)}
.ultahc{position:relative;margin:0 0 14px;border-radius:18px;padding:14px 16px;display:flex;gap:12px;align-items:center;background:linear-gradient(135deg,#fff1f6 0%,#fff7e6 100%);border:1px solid #f9c5d9;box-shadow:var(--shadow);overflow:hidden}
.ultahc .kue{font-size:40px;flex:none;animation:lvpop .7s ease}
.ultahc h3{margin:0;font-size:17px;color:#9d174d}.ultahc p{margin:4px 0 0;font-size:14px;line-height:1.45;color:#3b0a1e}
.ultahl{margin:12px 0;border-radius:14px;padding:10px 14px;background:linear-gradient(135deg,#fff1f6,#fff7e6);border:1px solid #f9c5d9;color:#831843;font-size:14px;line-height:1.5}
.ultahl b{color:#9d174d}
.pantun.ultah{background:linear-gradient(135deg,#fff1f6,#fff7e6);border-color:#f9c5d9;color:#831843;font-style:normal;font-weight:600}
.av .kh{position:absolute;bottom:-6px;right:-8px;font-size:15px}
#ultahFx{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:95}
#ultahFx span{position:absolute;bottom:-60px;animation-name:naik;animation-timing-function:ease-in;animation-fill-mode:forwards}
@keyframes naik{0%{transform:translateY(0) rotate(-6deg);opacity:0}10%{opacity:1}100%{transform:translateY(-115vh) rotate(8deg);opacity:.3}}
@media (prefers-reduced-motion:reduce){#ultahFx{display:none}}
</style>
</head>
<body>
<header class="hero">
  <div class="hero-in">
    <div class="logo"><img src="/logo-tki-form.png" alt="Takai"></div>
    <div class="t"><h1 id="hTitle">QA Production</h1><p id="hSub">Quality Assurance • Input harian</p><small class="ver">%%VERSI%%</small></div>
    <button type="button" class="avw" id="avw" onclick="bukaLevel()" aria-label="Karakter dan level saya"></button><div class="hero-r"><a class="mode" id="homeLink" href="/hari-ini" target="_top" style="display:none">&#8592; Dashboard</a><a class="mode" id="modeLink" href="#" target="_top" style="display:none"></a><button type="button" class="hlo" id="hLogout" title="Keluar" aria-label="Keluar" onclick="keluar()"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg></button></div>
  </div>
  <div class="accent"></div>
</header>

<div id="ultahFx" aria-hidden="true"></div>
<main class="wrap" id="app"><div class="loading"><div class="spin"></div>Memuat data master…</div></main>

<section class="done" id="done">
  <div class="ck"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
  <h2>Laporan terkirim</h2>
  <p id="doneMsg"></p>
  <div class="pantun" id="donePesan" style="display:none"></div>
  <div id="bungaFx" aria-hidden="true"></div>
  <div class="row">
    <button class="btn ghost" onclick="newReport(true)">Laporan member lain</button>
    <button class="btn" onclick="newReport(false)">Tambah laporan lagi</button>
  </div>
</section>

<div class="bar" id="bar" style="display:none">
  <div class="bar-in">
    <div class="bar-sum"><small id="sSum">0 part</small><b id="sSt"></b></div>
    <button class="btn" id="btnSend" onclick="openReview()">Periksa &amp; kirim
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg><span id="sFill"></span></button>
  </div>
</div>

<section class="scr" id="scr" role="dialog" aria-modal="true" onclick="if(event.target===this)scrBack()"><div class="scr-p">
  <div class="scr-h"><button type="button" aria-label="Kembali" onclick="scrBack()"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></button><h2 id="scrT"></h2><button type="button" id="scrDel" aria-label="Hapus" onclick="scrDel()"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button></div>
  <div class="scr-b" id="scrB"></div>
  <div class="scr-f"><button type="button" class="btn" id="scrOk" onclick="scrSave()"></button></div>
</div></section>

<div class="ov" id="pickOv" onclick="if(event.target===this)closePick()">
  <div class="sheet">
    <div class="sheet-h"><h3 id="pickTitle"></h3>
      <div class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input class="in" id="pickQ" placeholder="Cari…" autocomplete="off"></div></div>
    <div class="opts" id="pickList"></div>
  </div>
</div>

<div class="ov" id="revOv" onclick="if(event.target===this)closeReview()">
  <div class="sheet">
    <div class="sheet-h"><h3 id="rvTitle">Periksa sebelum kirim</h3></div>
    <div class="rv" id="rvBody"></div>
    <div class="sheet-f">
      <button class="btn ghost" onclick="closeReview()">Ubah</button>
      <button class="btn" id="btnConfirm" onclick="send()">Kirim laporan</button>
    </div>
  </div>
</div>

<div class="ov" id="edOv" onclick="if(event.target===this)closeEdit()">
  <div class="sheet">
    <div class="sheet-h"><h3>Edit laporan</h3></div>
    <div class="rv" id="edBody"></div>
    <div class="sheet-f ed-f">
      <button class="btn ghost" onclick="closeEdit()">Batal</button>
      <button class="btn dark" id="btnEdSave" onclick="saveEdit(false)">Simpan</button>
      <button class="btn" id="btnEdOk" onclick="saveEdit(true)">Simpan &amp; setujui</button>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
var M = null;                 // master data
var S = null;                 // state laporan
var uid = 0;
var DRAFT_KEY = 'qa-draft-v1', MEMBER_KEY = 'qa-member-v1';
// Login NIK (Vercel): operator terkunci ke namanya sendiri; leader/admin tetap boleh memilih member.
var ME=(window.BOOT&&BOOT.user)||null,LOCK=!!(ME&&ME.lock);
// Pop-up konfirmasi sendiri (pengganti confirm/prompt bawaan browser yang menampilkan nama domain).
// o: {title, msg, ok, cancel, danger, icon:'del'|'ok'|'out'|'warn', input:{label, placeholder, required}}
function ask(o,cb){
  var old=$('dlg');if(old)old.remove();
  var ic={del:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>',
    ok:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    out:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    warn:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'};
  var k=o.icon||(o.danger?'del':'ok'),d=document.createElement('div');
  d.id='dlg';d.className='dlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML='<div class="dlg-c"><div class="dlg-i '+(o.danger?'dg':k==='ok'?'okk':'')+'">'+ic[k]+'</div><h3>'+esc(o.title)+'</h3>'+(o.msg?'<p>'+esc(o.msg)+'</p>':'')
    +(o.input?'<label class="dlg-f"><span>'+esc(o.input.label||'')+'</span><textarea id="dlgIn" rows="3" placeholder="'+esc(o.input.placeholder||'')+'"></textarea><small id="dlgErr"></small></label>':'')
    +'<div class="dlg-b"><button type="button" class="dlg-x">'+esc(o.cancel||'Batal')+'</button><button type="button" class="dlg-ok'+(o.danger?' dg':'')+'">'+esc(o.ok||'Ya')+'</button></div></div>';
  document.body.appendChild(d);
  var tutup=function(){d.classList.add('out');document.removeEventListener('keydown',kd);setTimeout(function(){d.remove();},180);};
  var oke=function(){
    var v=null;
    if(o.input){v=$('dlgIn').value.trim();if(o.input.required&&!v){$('dlgErr').textContent='Wajib diisi';$('dlgIn').focus();return;}}
    tutup();cb(v);
  };
  var kd=function(e){if(e.key==='Escape')tutup();else if(e.key==='Enter'&&!o.input)oke();};
  document.addEventListener('keydown',kd);
  d.addEventListener('click',function(e){if(e.target===d)tutup();});
  d.querySelector('.dlg-x').onclick=tutup;d.querySelector('.dlg-ok').onclick=oke;
  setTimeout(function(){var f=o.input?$('dlgIn'):d.querySelector('.dlg-ok');if(f)f.focus();},60);
}
function keluar(){ask({title:'Keluar dari akun?',msg:'Anda masuk sebagai '+ME.name+'.',ok:'Keluar',icon:'out',danger:true},function(){fetch('/api/auth/logout',{method:'POST'}).then(function(){location.href=ME.leader?'/login':'/masuk';},function(){location.href=ME.leader?'/login':'/masuk';});});}
var IC = {
  cal:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg>',
  user:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  clock:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  clk:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  gear:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  edit:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  right:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  ck:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',

  chev:'<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  dn:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  copy:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  del:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  warn:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:1px"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'
};

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(id){return document.getElementById(id);}
function n(v){var x=parseFloat(String(v).replace(',','.'));return isNaN(x)?0:x;}
function fmt(x){return (Math.round(x*100)/100).toLocaleString('id-ID');}
function toast(msg){var t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('show');},2600);}
function cat(name){for(var i=0;i<M.categories.length;i++)if(M.categories[i].name===name)return M.categories[i];return null;}
function partOf(c,name){if(!c)return null;for(var i=0;i<c.parts.length;i++)if(c.parts[i].name===name)return c.parts[i];return null;}

/* ---------- server ---------- */
function call(fn,args,ok,fail){
  if(window.google&&google.script&&google.script.run){
    var r=google.script.run.withSuccessHandler(ok).withFailureHandler(function(e){(fail||showErr)(e&&e.message?e.message:String(e));});
    r[fn].apply(r,args||[]);
  } else { window.MOCK[fn].apply(null,(args||[]).concat([ok])); }
}
function showErr(m){toast(m);}

/* ---------- state ---------- */
function newItem(category){return {id:++uid,category:category||'',part:'',type:'',mc:'',normalQty:'',normalMin:'',otQty:'',otMin:'',mcMin:'',mcOtMin:'',lot:'',oiban:'',ng:['','','','','','','','','',''],ngNote:'',open:true,ngOpen:true};}
// Posisi NG "Lain-lain" di grup NG kategori itu (-1 bila tidak ada). Isinya wajib diberi catatan jenis NG.
function lainIdx(c){if(!c)return -1;for(var k=0;k<c.ng.length;k++)if(/^lain/i.test(c.ng[k]||''))return k;return -1;}
function newLt(){return {id:++uid,type:'',minutes:'',remarks:'',ot:libur()};}
// Lost time saat lembur (OT) tidak dihitung ke 480 menit normal, tapi ke jam OT.
function isOtLt(l){return !!l&&(l.ot===true||l.ot===1||l.ot==='1'||l.ot==='OT');}
function ltSum(list,ot){var t=0;(list||[]).forEach(function(l){if(isOtLt(l)===!!ot)t+=n(l.minutes);});return t;}
// Lost time harian yang langsung terisi di form baru (masih bisa diubah atau dihapus).
var DEF_LT=[['5S',10],['Briefing Pagi',5],['Input Laporan',5]];
// Member section lain (perbantuan) tidak diisi lost time otomatis dan tidak wajib 480 menit.
function helperOf(mb){return (M.helpers&&M.helpers[mb])||'';}
function helperSec(){return S?helperOf(S.member):'';}
// Sabtu/Minggu = hari libur: semua kerja dihitung lembur (OT), tanpa aturan 480 menit, batas OT libur.
function isLibur(d){if(!d)return false;var g=new Date(d+'T00:00:00').getDay();return g===0||g===6;}
function libur(){return !!S&&isLibur(S.date);}
function otMaxMin(d){return (isLibur(d)?(M.otLimitHolHrs||12):M.otLimitHrs)*60;}
function bebas(){return !!helperSec()||libur();}
// v7.4: izin setengah hari / pulang cepat / datang terlambat / izin keluar. Menit tidak bekerja mengurangi waktu kerja
// wajib (480 - izin), BUKAN lost time, jadi tidak menurunkan produktivitas dan tidak menambah jam kerja.
var IZIN_JENIS=[['Izin setengah hari',240],['Pulang cepat',0],['Datang terlambat',0],['Izin keluar',0]];
function izinMinOf(z){return z&&z.jenis?Math.max(0,Math.min(M.normalMin,n(z.min))):0;}
function izinMin(){return S&&S.izin&&!bebas()?izinMinOf(S.izin):0;}
function wajib(){return M.normalMin-izinMin();}
function wajibOf(s){return M.normalMin-izinMinOf(s&&s.izin);}
function izinTeks(z){return z&&izinMinOf(z)?z.jenis+' '+fmt(izinMinOf(z))+' mnt'+(z.ket?' ('+z.ket+')':''):'';}
function defLost(mb,d){if(helperOf(mb===undefined?(S&&S.member):mb)||isLibur(d===undefined?(S?S.date:M.today):d))return [];return DEF_LT.filter(function(d){return M.lostTypes.indexOf(d[0])>=0;}).map(function(d){var l=newLt();l.type=d[0];l.minutes=String(d[1]);l.auto=true;return l;});}
function freshState(keepMember){
  var mb=keepMember&&S?S.member:savedMember();
  return {date:M.today,member:mb,items:[newItem()],lost:defLost(mb,M.today),op:{min:'',ot:'',auto:true}};
}
// Part di mesin (bagian PF): menit yang diisi adalah menit MC jalan, waktu operator diisi sekali per laporan.
function isMc(it){var c=cat(it.category);return !!(c&&c.machines.length&&it.mc&&it.mc!=='-'&&it.mcMin!==undefined);}
function mcItems(){return S.items.filter(isMc);}
// v7.5: cek qty tidak wajar. pcs/jam baris ini dibanding standar Master Data (MC: qty / menit MC vs Std MC; lainnya: qty / menit orang vs STKI).
// Di atas M.qtyWarn% (130) = kuning, di atas M.qtyBlock% (200) = merah: qty harus diketik ulang + alasan. Sama dengan src/lib/qtyCheck.ts.
function QW(){return M.qtyWarn||130;}
function QB(){return M.qtyBlock||200;}
function qtyCek(it){
  var mc=isMc(it),q=n(it.normalQty)+n(it.otQty),m=mc?n(it.mcMin)+n(it.mcOtMin):n(it.normalMin)+n(it.otMin);
  var t=String(it.type||'').trim();if(t==='-')t='';var e=(M.std||{})[it.category+'|'+it.part+'|'+t],sd=e?(mc?e[1]||e[0]:e[0]):0;
  if(!q||!m||!sd)return null;var r=q/(m/60),p=Math.round(r/sd*100);
  return {rate:Math.round(r),std:sd,pct:p,lvl:p>QB()?2:p>QW()?1:0,mc:mc,q:q};
}
function qtyOk(it){var c=qtyCek(it);return !c||c.lvl<2||(String(it.qtyUlang||'').trim()===String(c.q)&&String(it.qtyAlasan||'').trim().length>=5);}
function qcTeks(c){return fmt(c.rate)+' pcs/jam'+(c.mc?' per MC':'')+' = '+c.pct+'% dari standar '+fmt(c.std);}
function qcHtml(it,ix){
  var c=qtyCek(it);if(!c)return '';
  if(c.lvl===0)return '<div class="qc ok">= <b>'+fmt(c.rate)+'</b> pcs/jam'+(c.mc?' per MC':'')+' · '+c.pct+'% dari standar '+fmt(c.std)+'</div>';
  if(c.lvl===1)return '<div class="qc w"><b>⚠️ '+esc(qcTeks(c))+'</b><small>Cek lagi qty dan menitnya. Biasanya paling tinggi ±'+fmt(Math.round(c.std*QW()/100))+' pcs/jam. Kalau sudah benar, tetap bisa dikirim.</small></div>';
  var u=String(it.qtyUlang||'').trim(),cocok=u===String(c.q);
  return '<div class="qc bad"><b>⛔ Tidak mungkin: '+esc(qcTeks(c))+'</b><small>Biasanya paling tinggi ±'+fmt(Math.round(c.std*QW()/100))+' pcs/jam. Cek qty dan menit (salah ketik nol?). Kalau memang benar, ketik ulang total qty dan tulis alasannya.</small>'
    +'<label class="f" data-k="qtyUlang"><span class="lb">Ketik ulang total qty ('+(n(it.otQty)&&n(it.normalQty)?'normal + OT':'pcs')+')</span><input class="in num" inputmode="numeric" autocomplete="off" value="'+esc(it.qtyUlang||'')+'" oninput="setQc('+ix+',\'qtyUlang\',this.value)"><small class="qcu'+(cocok?' ok':'')+'" id="qcu'+it.id+'">'+(u?(cocok?'✓ Sama':'✗ Belum sama dengan '+fmt(c.q)):'')+'</small></label>'
    +'<label class="f" data-k="qtyAlasan"><span class="lb">Alasan qty setinggi ini</span><input class="in" autocomplete="off" placeholder="Contoh: part kecil, 2 MC digabung" value="'+esc(it.qtyAlasan||'')+'" oninput="setQc('+ix+',\'qtyAlasan\',this.value)"></label></div>';
}
function setQc(ix,k,v){var it=S.items[ix];it[k]=v;changed();if(k==='qtyUlang'){var c=qtyCek(it),e=$('qcu'+it.id);if(c&&e){var u=String(v).trim(),ok=u===String(c.q);e.textContent=u?(ok?'✓ Sama':'✗ Belum sama dengan '+fmt(c.q)):'';e.className='qcu'+(ok?' ok':'');}}var el=$('it'+it.id),f=el&&el.querySelector('[data-k="'+k+'"]');if(f)f.classList.remove('err');}
// Satu MC hanya bisa jalan maksimal waktu kerja per hari. Bila 2 lot di MC yang sama, menit MC harus dibagi per lot.
// Total menit MC per mesin (semua lot dijumlah) untuk ringkasan di form, layar kirim dan halaman leader.
function mcTot(items){
  var t={},ks=[];
  (items||[]).forEach(function(it){if(!it.mc||it.mc==='-'||it.mcMin===undefined)return;var k=it.category+'|'+it.mc;if(!t[k]){t[k]={mc:it.mc,n:0,o:0,lots:[]};ks.push(k);}var e=t[k];e.n+=n(it.mcMin);e.o+=n(it.mcOtMin);e.lots.push({lot:it.lot||'?',n:n(it.mcMin),o:n(it.mcOtMin)});});
  return ks.map(function(k){return t[k];});
}
function mcBox(items,d){
  var l=mcTot(items);if(!l.length)return '';
  var dd=d===undefined&&S?S.date:d,maxO=otMaxMin(dd),lb=isLibur(dd);
  return '<div class="mcbox"><b>Total menit per MC</b>'+l.map(function(e){
    var bad=(lb?e.n>0:e.n>M.normalMin)||e.o>maxO;
    return '<div class="mcr'+(bad?' bad':'')+'"><span class="mcn">'+esc(e.mc)+'</span><span class="mcv">'+(lb?'OT '+fmt(e.o)+' / '+fmt(maxO):fmt(e.n)+' / '+M.normalMin+(e.o?' · OT '+fmt(e.o):''))+' mnt</span>'
      +(e.lots.length>1?'<small>'+e.lots.map(function(x){return 'Lot '+esc(x.lot)+': '+fmt(x.n)+(x.o?' + OT '+fmt(x.o):'');}).join(' + ')+'</small>':'')
      +(bad?'<small class="w">'+(lb&&e.n?'Hari libur: menit MC diisi di kolom Lembur (OT).':'Lebih dari waktu kerja. Bila beberapa lot, bagi menit MC per lot.')+'</small>':'')+'</div>';
  }).join('')+'</div>';
}
function drawMcSum(){var b=$('mcSum');if(b)b.innerHTML=mcBox(S.items,S.date);}
function mcOver(items,d){
  var t={},out=[];
  (items||[]).forEach(function(it){if(!it.mc||it.mc==='-'||it.mcMin===undefined)return;var k=it.category+'|'+it.mc,e=t[k]||(t[k]={mc:it.mc,n:0,o:0,rows:0});e.n+=n(it.mcMin);e.o+=n(it.mcOtMin);e.rows++;});
  Object.keys(t).forEach(function(k){var e=t[k];
    if(e.n>M.normalMin)out.push({mc:e.mc,msg:e.mc+' jalan normal total '+fmt(e.n)+' menit di '+e.rows+' baris (maks '+M.normalMin+'). Bila beberapa lot di MC yang sama, bagi menit MC per lot.'});
    var mo=otMaxMin(d);if(e.o>mo)out.push({mc:e.mc,msg:e.mc+' jalan OT total '+fmt(e.o)+' menit di '+e.rows+' baris (maks '+fmt(mo)+'). Bagi menit MC OT per lot.'});});
  return out;
}
// Menit operator untuk part tanpa mesin (normal / OT).
function nonMcMin(k){var t=0;S.items.forEach(function(i){if(!isMc(i))t+=n(i[k]);});return t;}
// Waktu jaga mesin otomatis: sisa 480 setelah lost time dan part tanpa mesin; OT = menit MC OT terlama.
function autoOp(){
  if(!S.op)S.op={min:'',ot:'',auto:true};
  if(!S.op.auto)return;
  var mc=mcItems();
  if(!mc.length){S.op.min='';S.op.ot='';return;}
  var lt=ltSum(S.lost,false);
  if(libur())S.op.min='';
  else if(helperSec()){var mx=0;mc.forEach(function(i){mx=Math.max(mx,n(i.mcMin));});S.op.min=mx?String(mx):'';}
  else S.op.min=String(Math.max(0,wajib()-nonMcMin('normalMin')-lt));
  var ot=0;mc.forEach(function(i){ot=Math.max(ot,n(i.mcOtMin));});S.op.ot=ot?String(ot):'';
}
function opMin(k){return mcItems().length&&S.op?n(S.op[k]):0;}
function workMin(){return nonMcMin('normalMin')+opMin('min');}
function workOt(){return nonMcMin('otMin')+opMin('ot');}
// "1-6, 8, 10-12" -> daftar oiban satu per satu (sama dengan uraiOiban_ di server).
function uraiOiban(text){
  var s=String(text||'').trim(),list=[],err='';
  if(!s)return {list:list,err:err};
  s=s.replace(/\s*(s\/d|s\.d\.?|sampai|~|–|—)\s*/gi,'-').replace(/(\d)\s*sd\s*(\d)/gi,'$1-$2').replace(/\s*-\s*/g,'-');
  s.split(/[,;.\s\/]+/).forEach(function(t){
    if(!t)return;
    var m=t.match(/^(\d+)-(\d+)$/);
    if(!m){list.push(t);return;}
    var a=+m[1],b=+m[2],w=m[1].charAt(0)==='0'?m[1].length:0;
    if(b<a||b-a>500){err='rentang oiban "'+t+'" tidak wajar';return;}
    for(var x=a;x<=b;x++){var v=String(x);while(w&&v.length<w)v='0'+v;list.push(v);}
  });
  return {list:list,err:err};
}
// Lot selalu 9 angka.
function lotInfo(v){v=String(v||'');if(!v)return '';return /^\d{9}$/.test(v)?'':'<span style="color:var(--red-d)">'+v.length+' dari 9 angka</span>';}
// Peringatan Lot & Oiban yang sering salah (tetap bisa dikirim bila memang benar).
function lotOibanWarn(items){
  var w=[],seen={};
  items.forEach(function(it){
    var nm=it.part+(it.mc&&it.mc!=='-'?' '+it.mc:'');
    uraiOiban(it.oiban).list.forEach(function(o){if(/^\d{4,}$/.test(o))w.push(nm+': oiban "'+o+'" terlalu panjang. Mungkin 2 nomor tergabung, pisahkan dengan koma.');});
    var key=uraiOiban(it.oiban).list.slice().sort().join(',');
    if(key&&it.mc&&it.mc!=='-'){if(seen[key]&&seen[key]!==it.mc)w.push('Oiban '+it.oiban+' sama persis di '+seen[key]+' dan '+it.mc+'. Pastikan tidak salah salin.');else seen[key]=it.mc;}
  });
  return w;
}
function oibanInfo(text){
  var o=uraiOiban(text);
  if(o.err)return '<span style="color:var(--red-d)">'+esc(o.err)+'. Contoh: 1-6, 8, 10-12</span>';
  if(o.list.length<2)return '';
  return o.list.length+' oiban: '+esc(o.list.length>12?o.list.slice(0,6).join(', ')+' … '+o.list.slice(-3).join(', '):o.list.join(', '));
}
function savedMember(){if(LOCK)return ME.name;try{var m=localStorage.getItem(MEMBER_KEY)||'';return M.members.indexOf(m)>=0?m:'';}catch(e){return '';}}
function saveMember(m){try{localStorage.setItem(MEMBER_KEY,m);}catch(e){}
}
function saveDraft(){try{if(M&&M.today)S.savedOn=M.today;localStorage.setItem(DRAFT_KEY,JSON.stringify(S));}catch(e){}}
function loadDraft(){try{var d=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');if(d&&d.items){d.op=d.op||{min:'',ot:'',auto:true};d.items.forEach(function(i){uid=Math.max(uid,i.id);if(i.mcMin===undefined){i.mcMin=i.normalMin;i.mcOtMin=i.otMin;}});(d.lost||[]).forEach(function(i){uid=Math.max(uid,i.id);});return d;}}catch(e){}return null;}
function clearDraft(){try{localStorage.removeItem(DRAFT_KEY);}catch(e){}}

/* ---------- render ---------- */
var EDP=null,EDL=null,ZD=null; // part / lost time / izin (draf) yang sedang dibuka di layar edit
function render(){
  var h='';
  h+='<div class="band"><div class="idrow">';
  h+='<label class="idc" data-k="date">'+IC.cal+'<div class="tx"><small>Tanggal</small><input type="date" value="'+esc(S.date)+'" onclick="try{this.showPicker()}catch(e){}" onchange="setTgl(this.value);this.closest(\'.idc\').classList.remove(\'err\')"></div></label>';
  if(LOCK)h+='<div class="idc" data-k="member">'+IC.user+'<div class="tx"><small>Nama member</small><b>'+esc(ME.name)+'</b></div></div>';
  else h+='<button type="button" class="idc" data-k="member" onclick="pickMember()">'+IC.user+'<div class="tx"><small>Nama member</small><b'+(S.member?'':' class="ph"')+'>'+esc(S.member||'Pilih nama Anda')+'</b></div></button>';
  h+='</div></div><div class="pane"><div id="tolakBox"></div><div id="ultahBox"></div><div id="notifBox"></div>'+tipHtml()+'<div class="meter" id="meter"></div><div id="existing"></div><div id="hist" class="subs" style="margin-top:12px"></div>';
  if(S.editId)h+='<div class="notice" style="margin-top:14px">'+IC.warn+'<div style="flex:1"><b>Sedang mengedit kiriman '+esc(fmtDate(S.date))+'</b> yang masih menunggu leader. Simpan untuk mengganti kiriman lama.<br><button class="btn ghost sm-btn" onclick="batalEdit()">Batal edit</button></div></div>';

  h+='<div class="sec-h"><h2>Pekerjaan produksi</h2><span class="cnt">'+S.items.length+' part</span></div>';
  S.items.forEach(function(it,ix){h+=partCard(it,ix);});
  h+='<button class="add" onclick="addItem()">'+IC.plus+' Tambah part</button><div id="mcSum">'+mcBox(S.items,S.date)+'</div>';
  if(mcItems().length){
    autoOp();
    h+='<div class="sec-h"><h2>Waktu kerja operator di mesin</h2><span class="cnt">'+mcItems().length+' MC</span></div>';
    h+='<div class="card"><p class="hint" style="margin:0 0 12px;font-size:13px;color:var(--muted)">Isi sekali saja, berapa menit Anda menjaga mesin hari ini (bukan dijumlah per MC). '
      +(S.op.auto?(libur()?'Hari libur: isi kolom Lembur (OT). OT terisi dari menit MC OT terlama.':helperSec()?'Terisi otomatis dari menit MC jalan terlama.':'Terisi otomatis dari '+wajib()+' menit dikurangi lost time dan part tanpa mesin.'):'<a href="#" onclick="S.op.auto=true;changed();render();return false">Hitung otomatis lagi</a>')+'</p><div class="grid g2">'
      +'<label class="f" data-k="opMin"><span class="lb">Normal (menit)</span><input class="in num" id="opMin" inputmode="decimal" value="'+esc(S.op.min)+'" oninput="S.op.min=this.value;S.op.auto=false;changed()"></label>'
      +'<label class="f" data-k="opOt"><span class="lb">Lembur / OT (menit)</span><input class="in num" id="opOt" inputmode="decimal" value="'+esc(S.op.ot)+'" oninput="S.op.ot=this.value;S.op.auto=false;changed()"></label>'
      +'</div></div>';
  }

  if(!bebas())h+=izinHtml();
  h+='<div class="sec-h" id="ltSec"><h2>Lost time / Another job</h2><span class="cnt">'+(S.lost.length?S.lost.length+' catatan':'0 catatan')+'</span></div>';
  h+='<div class="card ltcard">'+(EDL==null?'<div id="ltGap" style="padding-top:8px"></div>':'');
  if(!S.lost.length)h+='<div class="empty" style="padding-top:10px">'+(libur()?'Belum ada lost time. Tidak wajib di hari libur.':helperSec()?'Belum ada lost time. Tidak wajib untuk perbantuan.':'Belum ada lost time. Wajib bila waktu kerja kurang dari '+wajib()+' menit.')+'</div>';
  if(S.lost.some(function(l){return l.auto;}))h+='<p class="hint" style="margin:8px 0 0">5S, Briefing Pagi, dan Input Laporan sudah terisi otomatis. Ubah menitnya bila berbeda.</p>';
  else if(!bebas()&&DROPPED===S.date+'|'+S.member&&!S.lost.some(function(l){return DEF_LT.some(function(d){return d[0]===l.type;});}))
    h+='<div class="notice ok" style="margin:10px 0 4px"><div style="flex:1">5S, Briefing Pagi, dan Input Laporan sudah tercatat di kiriman sebelumnya hari ini, jadi tidak diisi lagi agar tidak dobel.<br><button class="btn ghost sm-btn" onclick="tambahDefLt()">'+IC.plus+' Tetap tambahkan</button></div></div>';
  S.lost.forEach(function(l,ix){
    var grp=(M.lostGroups||{})[l.type]||'';
    h+='<div class="ltl" id="lt'+l.id+'" onclick="openLtEd('+ix+')"><div class="tx"><b>'+esc(l.type||'Pilih jenis')+'</b><small>'+esc([grp,l.remarks].filter(Boolean).join(' • ')||'Ketuk untuk mengubah')+'</small></div>'
      +'<span class="mn'+(n(l.minutes)?'':' no')+'">'+(n(l.minutes)?fmt(n(l.minutes))+' mnt'+(isOtLt(l)?' OT':''):'– mnt')+'</span>'+IC.right+'</div>';
  });
  h+='<button class="add" onclick="S.lost.push(newLt());changed();openLtEd(S.lost.length-1)">'+IC.plus+' Tambah lost time</button>';
  h+='</div></div>';
  var ap=$('app');ap.innerHTML=h;
  if(!ap.dataset.an){ap.dataset.an='1';ap.classList.add('first');setTimeout(function(){ap.classList.remove('first');},900);}
  renderScr();
  updateBar();
  checkExisting();
  loadHist();
  loadLevel(); // v6.2/6.4: karakter & ucapan ulang tahun (render ulang mengosongkan #ultahBox)
  drawNotif();
}
function pcMin(it){var m=isMc(it)?n(it.mcMin)+n(it.mcOtMin):n(it.normalMin)+n(it.otMin);return m?'<span class="pm"><b>'+fmt(m)+'</b><small>menit</small></span>':IC.right;}
function partCard(it,ix){
  return '<div class="pcard" id="li'+it.id+'"><div class="pc-h" onclick="openPart('+ix+')"><div class="badge">'+(ix+1)+'</div>'
    +'<div class="ttl"><b>'+esc(it.part||'Part baru')+(it.type&&it.type!=='-'?' <span style="color:var(--muted);font-weight:600">'+esc(it.type)+'</span>':'')+'</b><small>'+esc(itemSummary(it))+'</small></div>'+pcMin(it)+'</div>'
    +'<div class="pc-a"><button type="button" onclick="dupItem('+ix+')">'+IC.copy+' Salin</button><button type="button" onclick="openPart('+ix+')">'+IC.edit+' Edit</button><button type="button" class="dl" onclick="delItem('+ix+')">'+IC.del+' Hapus</button></div></div>';
}
/* ---------- layar edit part / lost time ---------- */
function openPart(ix){EDP=ix;EDL=null;ZD=null;render();$('scrB').scrollTop=0;}
function openLtEd(ix){EDL=ix;EDP=null;ZD=null;render();$('scrB').scrollTop=0;}
function renderScr(){
  var s=$('scr'),b=$('scrB');
  if(EDP!=null&&!S.items[EDP])EDP=null;
  if(EDL!=null&&!S.lost[EDL])EDL=null;
  if(EDP==null&&EDL==null&&!ZD){if(s.classList.contains('open')){s.classList.remove('open');document.body.style.overflow='';}return;}
  var st=s.classList.contains('open')?b.scrollTop:0;
  s.classList.add('open');document.body.style.overflow='hidden';
  if(EDP!=null){$('scrT').textContent='Tambah / Edit Part';$('scrOk').textContent='Simpan part';b.innerHTML=itemHtml(S.items[EDP],EDP);}
  else if(EDL!=null){$('scrT').textContent='Tambah Lost Time';$('scrOk').textContent='Simpan lost time';b.innerHTML=ltBody(EDL);}
  else{$('scrT').textContent=S.izin?'Ubah izin':'Izin / pulang cepat';$('scrOk').textContent='Simpan izin';b.innerHTML=izBody();}
  $('scrDel').style.visibility=ZD&&!S.izin?'hidden':'';
  b.scrollTop=st;
}
function ltBody(ix){
  var l=S.lost[ix],grp=(M.lostGroups||{})[l.type]||'',h='<div class="ltb"><div id="ltGap"></div>';
  h+='<div class="f" data-k="type"><span class="lb">Kategori Lost Time <span class="req">*</span></span>'+pickBtn(l.type,'Pilih jenis','pickLt('+ix+')')+(grp?'<span class="tag'+(/^lost/i.test(grp)?' lt':'')+'">'+esc(grp)+'</span>':'')+'</div>';
  h+='<div class="f" data-k="minutes"><span class="lb">Durasi <span class="req">*</span></span><div class="dur"><button type="button" aria-label="Kurangi 5 menit" onclick="stepLt('+ix+',-5)">&minus;</button>'
    +'<input id="lti'+l.id+'" inputmode="decimal" placeholder="0" value="'+esc(l.minutes)+'" oninput="S.lost['+ix+'].minutes=this.value;S.lost['+ix+'].auto=false;this.closest(\'.f\').classList.remove(\'err\');changed()"><span>mnt</span>'
    +'<button type="button" class="pl" aria-label="Tambah 5 menit" onclick="stepLt('+ix+',5)">+</button></div></div>';
  var ot=isOtLt(l);
  h+='<div class="f" data-k="ot"><span class="lb">Waktu</span><div class="qchips"><button type="button" class="'+(ot?'':'on')+'" onclick="setLtOt('+ix+',false)">Jam normal</button><button type="button" class="'+(ot?'on':'')+'" onclick="setLtOt('+ix+',true)">Lembur (OT)</button></div><small class="hint" style="display:block;margin-top:4px">Pilih Lembur (OT) bila kegiatan ini dikerjakan saat jam lembur.</small></div>';
  h+='<label class="f"><span class="lb">Keterangan <small>(opsional)</small></span><textarea class="in" placeholder="Tuliskan keterangan…" oninput="S.lost['+ix+'].remarks=this.value;changed()">'+esc(l.remarks)+'</textarea></label>';
  var qk=quickLt(),cur=M.lostTypes.indexOf(l.type);
  if(cur>=0)qk=[cur].concat(qk.filter(function(i){return i!==cur;}));
  if(qk.length)h+='<div class="f gap"><span class="lb">Sering dipakai</span><div class="qchips">'+qk.map(function(i){return '<button type="button" class="'+(i===cur?'on':'')+'" onclick="setLtType('+ix+','+i+')">'+(i===cur?'':'+ ')+esc(M.lostTypes[i])+'</button>';}).join('')+'</div></div>';
  return h+'</div>';
}
function setLtOt(ix,v){var l=S.lost[ix];l.ot=!!v;l.auto=false;changed();render();}
function setLtType(ix,i){var l=S.lost[ix];l.type=M.lostTypes[i];l.auto=false;changed();render();}
function scrClose(){EDP=null;EDL=null;ZD=null;changed();render();}
function scrBack(){
  if(EDL!=null){var l=S.lost[EDL];if(l&&!l.type&&!n(l.minutes)&&!String(l.remarks||'').trim())S.lost.splice(EDL,1);}
  scrClose();
}
function scrMark(key,msg){
  var el=$('scrB').querySelector('[data-k="'+key+'"]');
  if(el){el.classList.add('err');el.scrollIntoView({behavior:'smooth',block:'center'});}
  toast(msg);
}
// Cek satu part saat Simpan part (aturan sama dengan validasi saat kirim).
function itemErr(it){
  var c=cat(it.category),p=partOf(c,it.part);
  if(!it.category)return ['category','Kategori belum dipilih'];
  if(!it.part)return ['part','Part belum dipilih'];
  if(p&&p.types.length&&!it.type)return ['type','Type belum dipilih'];
  if(c&&c.machines.length&&(!it.mc||it.mc==='-'))return ['mc','MC No belum dipilih'];
  if(!n(it.normalQty)&&!n(it.otQty))return ['normalQty','Qty normal atau OT belum diisi'];
  if(isMc(it)){
    if(n(it.normalQty)&&!n(it.mcMin))return ['mcMin','Menit MC jalan (normal) belum diisi'];
    if(n(it.otQty)&&!n(it.mcOtMin))return ['mcOtMin','Menit MC jalan (OT) belum diisi'];
  } else {
    if(n(it.normalQty)&&!n(it.normalMin))return ['normalMin','Menit normal belum diisi'];
    if(n(it.otQty)&&!n(it.otMin))return ['otMin','Menit OT belum diisi'];
  }
  var ob=uraiOiban(it.oiban);if(ob.err)return ['oiban',ob.err];
  var li=lainIdx(c);if(li>=0&&n(it.ng[li])&&!String(it.ngNote||'').trim()){it.ngOpen=true;return ['ngNote','NG Lain-lain diisi, tulis catatan jenis NG-nya'];}
  return null;
}
function scrSave(){
  if(EDP!=null){
    var e=itemErr(S.items[EDP]);
    if(e){render();scrMark(e[0],e[1]);return;}
  } else if(EDL!=null){
    var l=S.lost[EDL];
    if(!l.type){scrMark('type','Pilih kategori lost time');return;}
    if(!n(l.minutes)){scrMark('minutes','Isi durasi (menit)');return;}
  } else if(ZD){
    if(!ZD.jenis){scrMark('izJenis','Pilih jenis izin');return;}
    if(!(n(ZD.min)>0)){scrMark('izMin','Isi berapa menit tidak bekerja');return;}
    if(n(ZD.min)>=M.normalMin){scrMark('izMin','Izin seharian = tidak masuk. Minta leader menandai "Tidak masuk".');return;}
    S.izin={jenis:ZD.jenis,min:String(Math.round(n(ZD.min))),ket:String(ZD.ket||'').trim()};
    toast('Izin disimpan. Waktu kerja wajib '+wajib()+' menit.');
  }
  scrClose();
}
function scrDel(){
  if(EDP!=null){delItem(EDP,scrClose);return;}
  if(ZD){if(!S.izin){scrClose();return;}ask({title:'Hapus izin?',msg:izinTeks(S.izin),ok:'Hapus',danger:true},function(){S.izin=null;scrClose();toast('Izin dihapus');});return;}
  if(EDL!=null){var ix=EDL,l=S.lost[ix];ask({title:'Hapus lost time ini?',msg:(l&&l.type?l.type+' • ':'')+(l&&n(l.minutes)?fmt(n(l.minutes))+' menit':'Belum diisi'),ok:'Hapus',danger:true},function(){S.lost.splice(ix,1);scrClose();});}
}
function pickBtn(val,ph,onclick,disabled){
  return '<button type="button" class="pick" '+(disabled?'disabled ':'')+'onclick="'+onclick+'"><span'+(val?'':' class="ph"')+'>'+esc(val||ph)+'</span>'+IC.dn+'</button>';
}
function itemSummary(it){
  var mc=isMc(it),q=n(it.normalQty)+n(it.otQty), m=mc?n(it.mcMin)+n(it.mcOtMin):n(it.normalMin)+n(it.otMin), bits=[];
  if(it.category)bits.push(it.category);
  if(mc)bits.push(it.mc);
  if(q)bits.push(fmt(q)+' pcs');
  if(m)bits.push(fmt(m)+(mc?' mnt MC':' mnt'));
  return bits.join(' • ')||'Belum diisi';
}
// Warna dan ikon tiap kategori di pilihan kategori (urutan warna mengikuti urutan Master Data).
var CAT_COL=[['#D11F2A','#FDECEC'],['#E0465A','#FDF0F2'],['#2563EB','#EAF1FE'],['#38A169','#F1ECFE'],['#16A34A','#E9F8EE'],['#EA8A0C','#FEF4E6'],['#0284C7','#E7F4FC'],['#9333EA','#F4EBFE']];
var CAT_IC={gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  cube:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8"/></svg>',
  shield:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z"/><path d="M9 12l2 2 4-4"/></svg>',
  layers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/></svg>',
  drum:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v14c0 1.7 3.1 3 7 3s7-1.3 7-3V5M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>'};
function catLook(name,ci){var s=String(name||'').toLowerCase(),k=CAT_COL[ci%CAT_COL.length];
  var i=/shield/.test(s)?'shield':/drum/.test(s)?'drum':/pf/.test(s)&&/plasti/.test(s)?'layers':/iron/.test(s)&&!/senbetsu/.test(s)?'gear':'cube';
  return {c:k[0],b:k[1],i:CAT_IC[i]};}
function itemHtml(it,ix){
  var c=cat(it.category), p=partOf(c,it.part), types=p?p.types:[];
  var ngTot=it.ng.reduce(function(a,b){return a+n(b);},0);
  var h='<div class="itb" id="it'+it.id+'"><div>';
  h+='<div class="f" data-k="category"><span class="lb">Kategori <span class="req">*</span></span>';
  if(M.categories.length<=12){
    h+='<div class="cchips">'+M.categories.map(function(x,ci){var on=x.name===it.category,k=catLook(x.name,ci);return '<button type="button" class="cc'+(on?' on':'')+'" style="--c:'+k.c+';--cb:'+k.b+'" onclick="setCat('+ix+','+ci+')"><span class="ci">'+k.i+'</span>'+esc(x.name)+'</button>';}).join('')+'</div>';
  } else h+=pickBtn(it.category,'Pilih kategori','pickCat('+ix+')');
  h+='</div>';
  h+='<div class="grid'+(p&&types.length?' g2':'')+'" style="margin-top:12px">';
  h+='<div class="f" data-k="part"><span class="lb">Part name <span class="req">*</span></span>'+pickBtn(it.part,c?'Pilih part':'Pilih kategori dulu','pickPart('+ix+')',!c)+'</div>';
  if(p&&types.length){
    h+='<div class="f" data-k="type"><span class="lb">Type <span class="req">*</span></span><div class="seg">';
    types.forEach(function(t){h+='<button type="button" class="'+(it.type===t?'on':'')+'" onclick="setF('+ix+',\'type\',\''+esc(t)+'\',true)">'+esc(t)+'</button>';});
    h+='</div></div>';
  }
  h+='</div>';
  if(c&&c.machines.length)h+='<div class="f" data-k="mc" style="margin-top:12px"><span class="lb">MC No <span class="req">*</span>'+(it.part?' <small style="font-weight:500;color:var(--muted)">mesin yang biasa jalan part ini ditaruh paling depan</small>':'')+'</span>'+mcChips(ix)+'</div>';
  h+='<div class="sub">Hasil kerja</div><div class="grid g2 pairs">';
  var mc=isMc(it);
  h+=pairHtml(ix,IC.gear+'Normal','normalQty',mc?'mcMin':'normalMin',it,mc);
  h+=pairHtml(ix,IC.clk+'Lembur (OT)','otQty',mc?'mcOtMin':'otMin',it,mc);
  h+='</div><div id="qc'+it.id+'">'+qcHtml(it,ix)+'</div>';
  h+='<div class="grid g2" style="margin-top:12px">'
    +'<label class="f" data-k="lot"><span class="lb">Lot</span><input class="in" inputmode="numeric" pattern="[0-9]*" maxlength="9" autocomplete="off" placeholder="9 angka, contoh 312608097" value="'+esc(it.lot)+'" oninput="var v=this.value.replace(/\D/g,\'\').slice(0,9);if(v!==this.value)this.value=v;setF('+ix+',\'lot\',v);var e=$(\'lc'+it.id+'\');if(e)e.innerHTML=lotInfo(v)"><small class="ob-i" id="lc'+it.id+'">'+lotInfo(it.lot)+'</small></label>'
    +'<label class="f" data-k="oiban"><span class="lb">Oiban</span><input class="in" type="text" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Contoh: 1-6, 8" value="'+esc(it.oiban)+'" oninput="setF('+ix+',\'oiban\',this.value);var e=$(\'ob'+it.id+'\');if(e)e.innerHTML=oibanInfo(this.value)"><small class="ob-i" id="ob'+it.id+'">'+oibanInfo(it.oiban)+'</small></label></div>';
  var ngN=c?c.ng:[];
  h+='<button type="button" class="ng-t" onclick="S.items['+ix+'].ngOpen=!S.items['+ix+'].ngOpen;changed();render()"><span>Jumlah NG'+(c&&c.ngGroup?' <span style="color:var(--muted);font-weight:500">• '+esc(c.ngGroup)+'</span>':'')+'</span><span class="tot'+(ngTot?' has':'')+'" id="ngt'+it.id+'">'+(ngTot?fmt(ngTot)+' pcs':'Tidak ada')+'</span></button>';
  if(it.ngOpen){
    h+='<div class="ngs">';
    var shown=0;
    for(var k=0;k<10;k++){
      if(!ngN[k]&&!n(it.ng[k]))continue;shown++;
      h+='<div class="ngr'+(n(it.ng[k])?' has':'')+'" id="ngr'+it.id+'_'+k+'"><div class="nm">'+esc(ngN[k]||('NG'+(k+1)))+'</div><div class="stp">'
        +'<button type="button" aria-label="Kurangi" onclick="stepNg('+ix+','+k+',-1)">&minus;</button>'
        +'<input id="ngi'+it.id+'_'+k+'" inputmode="numeric" placeholder="0" value="'+esc(it.ng[k])+'" oninput="setNg('+ix+','+k+',this.value)">'
        +'<button type="button" class="pl" aria-label="Tambah" onclick="stepNg('+ix+','+k+',1)">+</button></div></div>';
    }
    if(!shown)h+='<div class="empty">Pilih kategori dulu untuk melihat jenis NG.</div>';
    h+='</div>';
    if(lainIdx(c)>=0)h+='<label class="f" data-k="ngNote" style="margin-top:10px"><span class="lb">NG Lain-lain itu apa? <small style="font-weight:500;color:var(--muted)">wajib bila NG Lain-lain diisi</small></span><input class="in" value="'+esc(it.ngNote||'')+'" placeholder="contoh: retak, salah ukuran" oninput="setF('+ix+',\'ngNote\',this.value)"></label>';
  }
  h+='</div></div>';
  return h;
}
function pairHtml(ix,title,q,m,it,mc){
  return '<div class="pair'+(q==='otQty'?' ot':'')+'"><div class="ph">'+title+'</div><div class="grid g2">'
    +'<label class="f" data-k="'+q+'"><span class="lb">Hasil (pcs)</span><input class="in num" inputmode="numeric" value="'+esc(it[q])+'" oninput="setF('+ix+',\''+q+'\',this.value)"></label>'
    +'<label class="f" data-k="'+m+'"><span class="lb">'+(mc?'Menit MC jalan':'Menit kerja')+'</span><input class="in num" inputmode="decimal" value="'+esc(it[m])+'" oninput="setF('+ix+',\''+m+'\',this.value)"></label>'
    +'</div></div>';
}

/* ---------- actions ---------- */
function changed(recheck){
  if(S.op&&S.op.auto){autoOp();var a=$('opMin'),b=$('opOt');if(a&&document.activeElement!==a)a.value=S.op.min;if(b&&document.activeElement!==b)b.value=S.op.ot;}
  saveDraft();updateBar();drawMcSum();if(recheck)checkExisting();
}
function setF(ix,k,v,rerender){
  S.items[ix][k]=v;changed();
  if(rerender){render();return;}
  var it=S.items[ix],el=$('it'+it.id);
  var sm=$('li'+it.id);sm=sm&&sm.querySelector('.ttl small');if(sm)sm.textContent=itemSummary(it);
  if(el){var f=el.querySelector('[data-k="'+k+'"]');if(f)f.classList.remove('err');}
  if(/^(normalQty|otQty|normalMin|otMin|mcMin|mcOtMin)$/.test(k)){var qd=$('qc'+it.id);if(qd)qd.innerHTML=qcHtml(it,ix);}
}
function setNg(ix,k,v){
  var it=S.items[ix];it.ng[k]=v;changed();
  var t=it.ng.reduce(function(a,b){return a+n(b);},0),el=$('ngt'+it.id);
  el.textContent=t?fmt(t)+' pcs':'Tidak ada';el.className='tot'+(t?' has':'');
  var r=$('ngr'+it.id+'_'+k);if(r)r.className='ngr'+(n(v)?' has':'');
}
function stepNg(ix,k,d){
  var it=S.items[ix],v=Math.max(0,n(it.ng[k])+d),el=$('ngi'+it.id+'_'+k);
  if(el)el.value=v?String(v):'';
  setNg(ix,k,v?String(v):'');
}
function stepLt(ix,d){
  var l=S.lost[ix],v=Math.max(0,n(l.minutes)+d),el=$('lti'+l.id);
  l.minutes=v?String(v):'';l.auto=false;if(el)el.value=l.minutes;changed();
}
// Pilihan cepat lost time: grup Lost Time dulu, lalu jenis lain yang belum ada di daftar.
function quickLt(){
  var g=M.lostGroups||{},used={},a=[],b=[];
  S.lost.forEach(function(l){used[l.type]=1;});
  M.lostTypes.forEach(function(t,i){if(used[t])return;(/^lost/i.test(g[t]||'')?a:b).push(i);});
  return a.concat(b).slice(0,6);
}
function addLt(i){
  var l=newLt();l.type=M.lostTypes[i];S.lost.push(l);changed();render();
  setTimeout(function(){var el=$('lti'+l.id);if(el){el.focus();el.scrollIntoView({behavior:'smooth',block:'center'});}},30);
}
function setCat(ix,ci){
  var it=S.items[ix],v=M.categories[ci].name;if(it.category!==v){it.category=v;it.part='';it.type='';it.mc='';}changed();render();
}
// MC No: mesin yang biasa menjalankan part ini tampil sebagai tombol, mesin lain lewat daftar.
function mcChips(ix){
  var it=S.items[ix],c=cat(it.category),info=c.mcInfo||{},key=it.part?normPT(it.part+(it.type&&it.type!=='-'?it.type:'')):'',list=[];
  if(key)c.machines.forEach(function(m){var f=info[m]||{};if(mcRuns(f.main,key))list.push([m,'mesin utama','']);});
  if(key)c.machines.forEach(function(m){var f=info[m]||{};if(!mcRuns(f.main,key)&&mcRuns(f.alt,key))list.push([m,'bisa ganti type','alt']);});
  list=list.slice(0,7);
  if(it.mc&&it.mc!=='-'&&!list.some(function(x){return x[0]===it.mc;}))list.unshift([it.mc,'','']);
  var h='<div class="mcg">';
  list.forEach(function(x){h+='<button type="button" class="'+(it.mc===x[0]?'on':'')+'" onclick="setF('+ix+',\'mc\',\''+esc(x[0])+'\',true)">'+esc(x[0])+(x[1]?'<small class="'+x[2]+'">'+x[1]+'</small>':'')+'</button>';});
  h+='<button type="button" class="more" onclick="pickMc('+ix+')">'+(list.length?'Mesin lain…':'Pilih MC…')+'</button>';
  return h+'</div>';
}
function toggleItem(ix){S.items[ix].open=!S.items[ix].open;changed();render();}
function addItem(){
  var last=S.items[S.items.length-1];
  S.items.push(newItem(last?last.category:''));changed();openPart(S.items.length-1);
}
function dupItem(ix){
  var src=S.items[ix],it=newItem(src.category);it.mc=src.mc;
  S.items.splice(ix+1,0,it);changed();openPart(ix+1);toast('Part baru dengan kategori '+(src.category||'sama')+' ditambahkan');
}
function delItem(ix,after){
  var it=S.items[ix],satu=S.items.length<=1;
  ask({title:satu?'Kosongkan part #1?':'Hapus part #'+(ix+1)+'?',msg:it&&it.part?it.part+(it.type&&it.type!=='-'?' '+it.type:'')+(it.category?' • '+it.category:''):'Part ini belum diisi.',ok:satu?'Kosongkan':'Hapus',danger:true},function(){
    if(S.items.length>1)S.items.splice(ix,1);else S.items=[newItem('')];
    changed();render();if(after)after();
  });
}
function updateBar(){
  var q=0,ng=0,m=0,o=0,lt=0,bs=$('btnSend');if(bs&&bs.firstChild)bs.firstChild.textContent=S.editId?'Simpan perubahan ':'Periksa & kirim ';
  S.items.forEach(function(i){q+=n(i.normalQty)+n(i.otQty);ng+=i.ng.reduce(function(a,b){return a+n(b);},0);});m=workMin();o=workOt();
  lt=ltSum(S.lost,false);o+=ltSum(S.lost,true);
  var W=wajib(),rest=W-m-lt,hasWork=S.items.some(function(i){return i.part||n(i.normalMin)||n(i.mcMin);})||S.lost.length;
  var np=S.items.filter(function(i){return i.part;}).length,overOt=o>otMaxMin(S.date),lb=libur();
  $('sSum').textContent=np+' part · '+fmt(q)+' pcs · NG '+fmt(ng)+(o?' · OT '+fmt(o/60)+' jam':'');
  var st=$('sSt');
  var hp=helperSec();
  if(!hasWork){st.textContent='Isi part atau lost time';st.className='';}
  else if(lb){st.textContent='Hari libur · OT '+fmt(o)+' menit'+(m?' · ada menit normal':'')+(overOt?' · lewat batas '+fmt(otMaxMin(S.date)/60)+' jam':'');st.className=!m&&o>0&&!overOt?'okc':'wc';}
  else if(hp){st.textContent=fmt(m+lt)+' menit'+(o?' + OT '+fmt(o)+' menit':'')+' perbantuan'+(rest<0?' · lebih dari '+M.normalMin:'')+(overOt?' · OT lewat batas':'');st.className=rest>=0&&!overOt?'okc':'wc';}
  else{st.textContent=(rest===0?fmt(m+lt)+' menit, siap dikirim':rest>0?'Kurang '+fmt(rest)+' menit dari '+W:'Lebih '+fmt(-rest)+' menit dari '+W)+(overOt?' · OT lewat batas':'');st.className=rest===0&&!overOt?'okc':'wc';}
  var sf=$('sFill');if(sf){var tt=m+lt;sf.style.width=(hasWork?Math.min(100,(lb?o/otMaxMin(S.date):tt/(W||1))*100):0)+'%';sf.className=hasWork&&(lb?!m&&o>0:(rest===0||hp&&rest>0))&&!overOt?'ok':rest<0||lb&&m?'ov':'';}
  drawMeter(m,lt,o,hasWork);
  var g=$('ltGap');if(!g)return;
  if(!hasWork){g.innerHTML='';return;}
  if(lb){g.innerHTML='<div class="notice ok" style="margin:0 0 14px"><div><b>Hari libur (Sabtu/Minggu):</b> semua kerja dihitung lembur. Isi hasil dan menit di kolom <b>Lembur (OT)</b>, tidak perlu '+M.normalMin+' menit. Batas OT hari libur '+fmt(otMaxMin(S.date)/60)+' jam.</div></div>';return;}
  if(hp){g.innerHTML='<div class="notice ok" style="margin:0 0 14px"><div>Perbantuan dari section <b>'+esc(hp)+'</b>: isi menit yang benar-benar membantu saja (normal dan/atau OT). Tidak perlu '+M.normalMin+' menit dan lost time tidak wajib.</div></div>';return;}
  var zt=izinMin()?' (480 dikurangi izin '+fmt(izinMin())+')':'';
  if(rest>0)g.innerHTML='<div class="notice" style="margin:0 0 14px">'+IC.warn+'<div style="flex:1">Waktu tercatat '+fmt(m)+' menit kerja + '+fmt(lt)+' menit lost time dari '+W+' menit'+zt+'. <b>Isi lost time untuk sisa '+fmt(rest)+' menit.</b><br><button class="btn ghost" style="height:36px;margin-top:8px;font-size:13px" onclick="fillGap('+rest+')">'+IC.plus+' Tambah lost time '+fmt(rest)+' menit</button>'
    +(S.izin?'':'<br><button class="btn ghost" style="height:36px;margin-top:8px;font-size:13px" onclick="tambahIzin('+rest+')">'+IC.plus+' Saya izin / pulang cepat '+fmt(rest)+' menit</button>')+'</div></div>';
  else if(rest===0)g.innerHTML='<div class="notice ok" style="margin:0 0 14px"><div>Waktu kerja lengkap: '+W+' menit tercatat'+zt+'.</div></div>';
  else g.innerHTML='';
}
// Meter waktu kerja: menit produksi + lost time dibanding waktu kerja normal (480).
function drawMeter(m,lt,o,hasWork){
  var el=$('meter');if(!el)return;
  var N=wajib(),tot=m+lt,rest=N-tot,C=326.7;
  if(!el.querySelector('.rg'))el.innerHTML='<div class="rg"><div class="rg-c"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="rg-t"/><circle cx="60" cy="60" r="52" class="rg-l" id="rgL" stroke-dasharray="326.7" stroke-dashoffset="326.7" transform="rotate(-90 60 60)"/><circle cx="60" cy="60" r="52" class="rg-p" id="rgP" stroke-dasharray="326.7" stroke-dashoffset="326.7" transform="rotate(-90 60 60)"/></svg>'
    +'<div class="rg-n"><b id="rgTot">0</b><small id="rgN">/ '+N+' menit</small></div></div>'
    +'<div class="rg-i"><small>Waktu kerja hari ini</small><b id="rgSt"></b><div class="rg-leg" id="rgLeg"></div></div></div>';
  var sc=Math.max(N,tot)||1,pp=Math.min(1,m/sc),lp=Math.min(1,(m+lt)/sc);
  $('rgP').style.strokeDashoffset=(C*(1-pp)).toFixed(1);
  $('rgL').style.strokeDashoffset=(C*(1-lp)).toFixed(1);
  $('rgTot').textContent=fmt(tot);if($('rgN'))$('rgN').textContent='/ '+N+' menit';
  var st=$('rgSt');
  if(!hasWork){st.textContent='Belum diisi';st.className='';}
  else if(libur()){st.innerHTML=(m?'Isi di kolom OT':IC.ck+' Hari libur');st.className=m?'lb2':'ok';}
  else if(helperSec()&&rest>=0){st.innerHTML=IC.ck+' Perbantuan';st.className='ok';}
  else if(rest===0){st.innerHTML=IC.ck+' Lengkap';st.className='ok';}
  else if(rest>0){st.textContent='Kurang '+fmt(rest)+' menit';st.className='kr';}
  else{st.textContent='Lebih '+fmt(-rest)+' menit';st.className='lb2';}
  $('rgLeg').innerHTML='<span>Produksi <b>'+fmt(m)+'</b> mnt</span><span class="l">Lost time <b>'+fmt(lt)+'</b> mnt</span>'+(o?'<span class="o">Lembur <b>'+fmt(o)+'</b> mnt</span>':'')+(izinMin()?'<span class="z">Izin <b>'+fmt(izinMin())+'</b> mnt</span>':'');
}
function gapMinutes(){return wajib()-workMin()-ltSum(S.lost,false);}
function fillGap(rest){
  var ix=-1;S.lost.forEach(function(l,i){if(ix<0&&!n(l.minutes))ix=i;});
  if(ix>=0)S.lost[ix].minutes=String(rest);else{var l=newLt();l.minutes=String(rest);S.lost.push(l);ix=S.lost.length-1;}
  changed();openLtEd(ix);
  toast('Pilih jenis lost time untuk '+fmt(rest)+' menit');
}
// v7.4: izin / pulang cepat. Di form hanya ringkasan (ketuk untuk ubah); isian di layar bawah dengan tombol Simpan,
// supaya tidak berubah karena kepencet. Hanya hari kerja QA (bukan perbantuan / hari libur).
var IZIN_INFO={'Izin setengah hari':'Tidak bekerja setengah hari (4 jam)','Pulang cepat':'Pulang sebelum jam kerja selesai','Datang terlambat':'Masuk setelah jam kerja mulai','Izin keluar':'Keluar sebentar lalu kembali bekerja'};
var IZIN_CEPAT=[30,60,90,120,180,240];
function izinHtml(){
  var z=S.izin,h='<div class="sec-h" id="izSec"><h2>Izin / pulang cepat</h2><span class="cnt">'+(z?'wajib '+wajib()+' mnt':'jika ada')+'</span></div>';
  if(!z)return h+'<button class="add" onclick="openIzin()">'+IC.plus+' Tambah izin / pulang cepat</button>';
  return h+'<div class="card izcard"><div class="ltl izl" onclick="openIzin()"><span class="izi">🕒</span><div class="tx"><b>'+esc(z.jenis)+'</b><small>'+esc(z.ket||'Ketuk untuk mengubah')+'</small></div><span class="mn">'+fmt(izinMinOf(z))+' mnt</span>'+IC.right+'</div>'
    +'<p class="hint izh">Waktu kerja wajib hari ini <b>'+M.normalMin+' − '+fmt(izinMinOf(z))+' = '+wajib()+' menit</b>. Izin bukan lost time.</p></div>';
}
function openIzin(min){
  var z=S.izin;ZD=z?{jenis:z.jenis,min:String(z.min),ket:z.ket||''}:{jenis:'',min:min?String(min):'',ket:''};
  EDP=null;EDL=null;render();$('scrB').scrollTop=0;
}
function tambahIzin(min){openIzin(min);}
function izBody(){
  var z=ZD,m=Math.round(n(z.min)),h='<div class="ltb izb">';
  h+='<div class="f" data-k="izJenis"><span class="lb">Jenis izin <span class="req">*</span></span><div class="izopt">'
    +IZIN_JENIS.map(function(j,k){var on=z.jenis===j[0];return '<button type="button" class="'+(on?'on':'')+'" onclick="izJenis('+k+')"><span class="rd"></span><span class="tx"><b>'+esc(j[0])+'</b><small>'+esc(IZIN_INFO[j[0]])+'</small></span></button>';}).join('')+'</div></div>';
  h+='<div class="f" data-k="izMin"><span class="lb">Lama tidak bekerja <span class="req">*</span></span><div class="dur"><button type="button" aria-label="Kurangi 15 menit" onclick="izStep(-15)">&minus;</button>'
    +'<input id="izMin" inputmode="numeric" placeholder="0" value="'+esc(z.min)+'" oninput="ZD.min=this.value;this.closest(\'.f\').classList.remove(\'err\');izHasil()"><span>mnt</span>'
    +'<button type="button" class="pl" aria-label="Tambah 15 menit" onclick="izStep(15)">+</button></div>'
    +'<div class="qchips">'+IZIN_CEPAT.map(function(v){return '<button type="button" class="'+(m===v?'on':'')+'" onclick="izSet('+v+')">'+(v%60?fmt(v/60).replace('.',',')+' jam':v/60+' jam')+'</button>';}).join('')+'</div></div>';
  h+='<div id="izHasil">'+izHasilHtml()+'</div>';
  h+='<label class="f"><span class="lb">Keterangan <small>(opsional)</small></span><textarea class="in" maxlength="80" placeholder="mis. ke dokter, urusan keluarga" oninput="ZD.ket=this.value">'+esc(z.ket)+'</textarea></label>';
  return h+'</div>';
}
function izHasilHtml(){
  var m=Math.round(n(ZD.min));
  if(!(m>0))return '<div class="izres">Pilih atau isi lama izin. Setengah hari = 4 jam (240 menit).</div>';
  if(m>=M.normalMin)return '<div class="izres bad">'+fmt(m)+' menit = tidak masuk seharian. Minta leader menandai "Tidak masuk".</div>';
  return '<div class="izres ok">Waktu kerja wajib hari ini<b>'+M.normalMin+' − '+fmt(m)+' = '+(M.normalMin-m)+' menit</b><small>Izin tidak dihitung lost time dan tidak mengurangi produktivitas.</small></div>';
}
function izHasil(){var e=$('izHasil');if(e)e.innerHTML=izHasilHtml();var m=Math.round(n(ZD.min));[].forEach.call(document.querySelectorAll('.izb .qchips button'),function(b,i){b.classList.toggle('on',IZIN_CEPAT[i]===m);});}
function izRedraw(){var b=$('scrB'),st=b.scrollTop;b.innerHTML=izBody();b.scrollTop=st;}
function izJenis(k){var j=IZIN_JENIS[k];ZD.jenis=j[0];if(j[1])ZD.min=String(j[1]);izRedraw();}
function izSet(v){ZD.min=String(v);izRedraw();}
function izStep(d){ZD.min=String(Math.max(0,Math.min(M.normalMin-15,Math.round(n(ZD.min))+d)));izRedraw();}
var existTimer=null,existCache={};
function existHtml(r,mb){
  var h='';
  if(r.prod||r.lt)h+='<div class="notice">'+IC.warn+'<div>'+esc(mb)+' sudah punya '+r.prod+' baris produksi dan '+r.lt+' baris lost time yang disetujui di tanggal ini. Kirim lagi hanya untuk tambahan, bukan ulangan.</div></div>';
  if(r.subs&&r.subs.length){
    h+='<div class="subs">';
    r.subs.forEach(function(x){
      var cls=x.status==='Disetujui'?'ok':(x.status==='Ditolak'?'no':'w');
      h+='<div class="subrow"><div class="grow"><b>Kiriman '+esc(x.sent.slice(11))+'</b> • '+x.parts+' part'
        +(x.status==='Ditolak'&&x.note?'<br><span style="color:var(--red-d)">Alasan: '+esc(x.note)+'</span>':'')
        +(x.leader&&x.status!=='Menunggu'?'<br><span style="color:var(--muted)">oleh '+esc(x.leader)+'</span>':'')
        +(x.status==='Ditolak'&&x.items&&(x.items.length||x.lostTimes.length)?'<br><button class="btn ghost sm-btn" onclick="pakaiUlang(\''+esc(x.id)+'\')">Perbaiki &amp; kirim ulang</button>':'')
        +'</div><span class="pill '+cls+'">'+esc(x.status)+'</span></div>';
    });
    h+='</div>';
  }
  return h;
}
function checkExisting(force){
  var box=$('existing');if(!box)return;
  if(!S.date||!S.member){box.innerHTML='';return;}
  var key=S.date+'|'+S.member;
  if(existCache[key]&&!force){if(dropAuto(existCache[key]))return;box.innerHTML=existHtml(existCache[key],S.member);return;}
  clearTimeout(existTimer);
  existTimer=setTimeout(function(){
    var d=S.date,mb=S.member;
    call('cekLaporan',[d,mb],function(r){
      existCache[d+'|'+mb]=r;
      if(d!==S.date||mb!==S.member||!$('existing'))return;
      if(dropAuto(r))return;
      $('existing').innerHTML=existHtml(r,mb);
    },function(){});
  },350);
}

// Bila hari itu member sudah kirim, lost time harian otomatis tidak diisi lagi.
var DROPPED='';
function tambahDefLt(){S.lost=S.lost.concat(defLost().map(function(l){l.auto=false;return l;}));DROPPED='';changed();render();}
function dropAuto(r){
  var sudah=r.lt>0||(r.subs||[]).some(function(x){return x.status!=='Ditolak';}),key=S.date+'|'+S.member;
  if(sudah&&!S.lost.some(function(l){return l.auto;})){if(DROPPED===key)return false;DROPPED=key;render();return true;}
  if(!sudah){if(!DROPPED||S.lost.some(function(l){return l.auto;}))return false;DROPPED='';var add=defLost().filter(function(d){return !S.lost.some(function(l){return l.type===d.type;});});if(!add.length)return false;S.lost=add.concat(S.lost);saveDraft();render();return true;}
  S.lost=S.lost.filter(function(l){return !l.auto;});
  DROPPED=S.date+'|'+S.member;
  saveDraft();render();
  toast('5S, briefing, dan input laporan sudah ada di kiriman sebelumnya, jadi tidak diisi lagi');
  return true;
}
// Muat isi kiriman ke form. editId diisi bila kiriman Menunggu diedit (akan diganti saat simpan).
function muatKiriman(x,editId,yakin){
  if(!yakin&&(S.items.some(function(i){return i.part;})||S.lost.some(function(l){return !l.auto;}))){ask({title:'Ganti isian form?',msg:'Isian di form sekarang akan diganti dengan isi kiriman ini.',ok:'Lanjutkan',icon:'warn'},function(){muatKiriman(x,editId,true);});return;}
  S.items=(x.items||[]).map(function(it){var o=newItem(it.category);Object.keys(it).forEach(function(k){if(k!=='id')o[k]=it[k];});if(it.mcMin===undefined){o.mcMin=it.normalMin;o.mcOtMin=it.otMin;}o.ng=(it.ng||[]).concat(['','','','','','','','','','']).slice(0,10);o.open=false;o.ngOpen=false;return o;});
  S.op=x.op?{min:String(x.op.min||''),ot:String(x.op.ot||''),auto:false}:{min:'',ot:'',auto:true};
  if(!S.items.length)S.items=[newItem()];
  S.lost=(x.lostTimes||[]).map(function(l){var o=newLt();o.type=l.type;o.minutes=l.minutes;o.remarks=l.remarks||'';o.ot=isOtLt(l);return o;});
  if(x.date)S.date=x.date;
  S.izin=x.izin&&x.izin.jenis?{jenis:x.izin.jenis,min:String(x.izin.min||''),ket:x.izin.ket||''}:null;
  S.editId=editId||'';S.editSent=editId?x.sent:'';
  changed(true);render();window.scrollTo(0,0);
  toast(editId?'Kiriman dimuat. Ubah yang perlu lalu tekan Simpan perubahan.':'Isi kiriman yang ditolak sudah dimuat. Perbaiki yang salah lalu kirim lagi.');
}
// Isi form dari kiriman yang ditolak, supaya member cukup memperbaiki yang salah.
function pakaiUlang(id){
  var r=existCache[S.date+'|'+S.member],x=r&&(r.subs||[]).filter(function(z){return z.id===id;})[0];
  if(!x)x=(HIST.list||[]).filter(function(z){return z.id===id;})[0];
  if(x)muatKiriman(x,'');
}
function editKirimanSaya(id){var x=(HIST.list||[]).filter(function(z){return z.id===id;})[0];if(x)muatKiriman(x,id);}
function batalEdit(){ask({title:'Batalkan edit?',msg:'Isian di form akan dikosongkan.',ok:'Batalkan edit',cancel:'Kembali',icon:'warn',danger:true},function(){S=freshState(true);saveDraft();render();});}

/* ---------- v6.2: tips harian + karakter & level ---------- */
function tipHtml(){
  var t=window.BOOT&&BOOT.tip;if(!t||!t.teks)return '';
  var k3=t.jenis==='K3';
  return '<div class="tipd'+(k3?' k3':'')+'"><div class="ic">'+(k3?'🦺':'💡')+'</div><div><h4>'+(k3?'Tips K3 hari ini':'Tips kurangi NG hari ini')+'</h4><p>'+esc(t.teks)+'</p></div></div>';
}
var LV={member:'',d:null};
// v6.6: notifikasi HP (web push). Kartu ajakan muncul sekali sampai diaktifkan / ditutup.
var NOTIF={sent:false};
function notifBisa(){return !!(ME&&window.BOOT&&BOOT.vapid&&('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window));}
function b64u(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var r=atob(s),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a;}
function langgan(cb){
  navigator.serviceWorker.register('/sw.js').then(function(){return navigator.serviceWorker.ready;}).then(function(reg){
    return reg.pushManager.getSubscription().then(function(sub){return sub||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(BOOT.vapid)});});
  }).then(function(sub){
    return fetch('/api/push/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sub:sub.toJSON(),perangkat:navigator.userAgent})}).then(function(r){return r.json();});
  }).then(function(j){NOTIF.sent=!!(j&&j.ok);cb&&cb(j&&j.ok?null:((j&&j.error)||'Gagal menyimpan.'));})
  .catch(function(e){cb&&cb('Notifikasi tidak bisa diaktifkan di HP ini.');});
}
function drawNotif(){
  var b=$('notifBox');if(!b)return;b.innerHTML='';
  if(!notifBisa())return;
  if(Notification.permission==='granted'){if(!NOTIF.sent){NOTIF.sent=true;langgan();}return;}
  if(Notification.permission==='denied')return;
  try{var tt=Number(localStorage.getItem('qa-notif-tutup'))||0;if(tt&&Date.now()-tt<3*864e5)return;}catch(e){}
  b.innerHTML='<div class="notifc"><div class="nk">🔔</div><div class="nt"><b>Aktifkan notifikasi</b><small>Dapat kabar saat laporan disetujui / ditolak, dan pengingat kalau belum kirim.</small></div>'
    +'<div class="nb"><button class="ya" onclick="aktifNotif()">Aktifkan</button><button class="no" onclick="tutupNotif()">Nanti</button></div></div>';
}
function aktifNotif(){
  var b=$('notifBox');
  Notification.requestPermission().then(function(p){
    if(p!=='granted'){if(b)b.innerHTML='';try{localStorage.setItem('qa-notif-tutup',String(Date.now()));}catch(e){}return;}
    if(b)b.innerHTML='<div class="notifc"><div class="nk">⏳</div><div class="nt"><b>Mengaktifkan…</b></div></div>';
    langgan(function(err){if(!b)return;b.innerHTML=err?'<div class="notifc"><div class="nk">⚠️</div><div class="nt"><b>Belum berhasil</b><small>'+esc(err)+'</small></div></div>':'<div class="notifc ok"><div class="nk">✅</div><div class="nt"><b>Notifikasi aktif</b><small>Kabar laporan akan muncul di HP ini.</small></div></div>';if(!err)setTimeout(function(){if(b)b.innerHTML='';},4000);});
  });
}
function tutupNotif(){try{localStorage.setItem('qa-notif-tutup',String(Date.now()));}catch(e){}var b=$('notifBox');if(b)b.innerHTML='';}
function loadLevel(){
  var w=$('avw');if(!w)return;
  if(!S||!S.member){LV={member:'',d:null};w.classList.remove('on');drawUltah();return;}
  if(LV.member===S.member&&LV.d){drawAv();return;}
  var mb=S.member;LV={member:mb,d:null};
  call('levelMember',[mb],function(d){if(LV.member!==mb)return;LV.d=d;drawAv();cekNaikLevel(mb,d);},function(){if(LV.member===mb)w.classList.remove('on');});
}
function avHtml(d){return '<span class="av lv'+d.level.lv+'">'+d.karakter.emoji+(d.level.lv===5?'<span class="cr">👑</span>':'')+(d.ultah?'<span class="kh">🎂</span>':'')+'</span>';}
// v6.4: kartu ucapan + balon saat member berulang tahun (balon sekali per hari per member di perangkat ini).
function drawUltah(){
  var b=$('ultahBox'),d=LV.d;if(!b)return;
  if(!d||!d.ultah){b.innerHTML='';return;}
  b.innerHTML='<div class="ultahc"><div class="kue">🎂</div><div><h3>Selamat Ulang Tahun! 🎉</h3><p>'+esc(d.ucapan)+'</p></div></div>';
  var key='qa-ultah-'+LV.member+'-'+((window.M&&M.today)||'');
  try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1');}catch(e){}
  balon();
}
function balon(){
  var fx=$('ultahFx');if(!fx)return;
  var e=['🎈','🎉','🎂','🎁','🎈','🥳','🎊'],h='';
  for(var i=0;i<24;i++){h+='<span style="left:'+(Math.random()*94).toFixed(1)+'%;animation-delay:'+(Math.random()*2.5).toFixed(2)+'s;animation-duration:'+(4+Math.random()*3).toFixed(2)+'s;font-size:'+(24+Math.random()*20).toFixed(0)+'px">'+e[i%e.length]+'</span>';}
  fx.innerHTML=h;setTimeout(function(){fx.innerHTML='';},10000);
}
function drawAv(){
  var w=$('avw'),d=LV.d;if(!w||!d){if(w)w.classList.remove('on');return;}
  var sub=!d.next?'Level tertinggi':d.poin>=d.next.poin?'Poin cukup, cek syarat':(d.poin+'/'+d.next.poin+' → Lv '+d.next.lv);
  w.innerHTML=avHtml(d)+'<span class="avt"><b>Lv '+d.level.lv+' · '+esc(d.level.nama)+'</b><span>'+esc(sub)+'</span><span class="avbar" style="display:block"><i style="width:'+Math.round(d.progress*100)+'%"></i></span></span>';
  w.classList.add('on');
  drawUltah();
}
function cekNaikLevel(mb,d){
  var key='qa-lv-'+mb,old=0;try{old=Number(localStorage.getItem(key))||0;localStorage.setItem(key,String(d.level.lv));}catch(e){return;}
  if(old&&d.level.lv>old)lvSheet('<div class="lvcel"><div class="big">'+d.karakter.emoji+'</div><h3>Selamat, naik ke Lv '+d.level.lv+'!</h3><p class="lvnote">'+esc(mb)+' sekarang <b>'+esc(d.level.nama)+'</b>'+(d.level.lv===5?' 👑':'')+'. Pertahankan kualitasnya ya.</p></div><button class="lvbtn" onclick="tutupLv()">Mantap!</button>');
}
function lvSheet(html){tutupLv();var m=document.createElement('div');m.className='lvs';m.id='lvs';m.onclick=function(e){if(e.target===m)tutupLv();};m.innerHTML='<div class="lvp">'+html+'</div>';document.body.appendChild(m);}
function tutupLv(){var m=$('lvs');if(m)m.remove();}
function pct(v){return v==null?'-':Math.round(v*100)+'%';}
function bukaLevel(){
  var d=LV.d;if(!d)return;
  var h='<div class="lvhd">'+avHtml(d)+'<div><b>Lv '+d.level.lv+' · '+esc(d.level.nama)+'</b><small>'+esc(LV.member)+' · '+d.poin+' poin</small></div></div>';
  if(d.next){
    h+='<div class="lvbar"><i style="width:'+Math.round(d.progress*100)+'%"></i></div><small style="color:#666;font-size:12px">Menuju Lv '+d.next.lv+' '+esc(d.next.nama)+': '+(d.poin>=d.next.poin?'poin sudah cukup ('+d.poin+'), tinggal syarat kualitas':d.poin+' / '+d.next.poin+' poin')+'</small>';
    h+='<div class="lvk'+(d.kurang.length?'':' ok')+'">'+(d.kurang.length?'<b>Yang masih kurang:</b><br>• '+d.kurang.map(esc).join('<br>• '):'Semua syarat Lv '+d.next.lv+' sudah terpenuhi.')+'</div>';
  }else h+='<div class="lvk ok">Level tertinggi. Pertahankan achievement ≥ 95% dan tanpa laporan ditolak agar tidak turun.</div>';
  h+='<div class="lvst"><div><b>'+pct(d.ach30)+'</b><small>Achievement 30 hr</small></div><div><b>'+d.streak+'/5 🔥</b><small>Streak bonus</small></div><div><b>'+d.hari+'</b><small>Hari disetujui</small></div></div>';
  h+='<div class="lvt"><h4>Cara dapat poin (per hari, maks 8; jam kirim dari kiriman pertama yang disetujui)</h4><div><span>Laporan disetujui leader</span><span>+2</span></div><div><span>Kirim maks 30 menit setelah jam kerja selesai: s.d. 16:30, lembur 1 jam s.d. 17:30, lembur 2,5 jam s.d. 19:00</span><span>+2</span></div><div><span>Kirim lewat dari itu atau besoknya</span><span>−1</span></div><div><span>Langsung disetujui, tanpa ditolak/diedit</span><span>+2</span></div><div><span>Pernah ditolak atau diedit leader</span><span>−1</span></div><div><span>Achievement ≥ 90%</span><span>+2</span></div><div><span>Bonus: 5 laporan berturut-turut tepat waktu &amp; langsung disetujui (hari tidak masuk tidak memutus)</span><span>+5</span></div></div>';
  h+='<div class="lvt"><h4>Syarat level (achievement rata-rata 30 hari terakhir)</h4>';
  var LVS=[[1,'Pemula',0,0],[2,'Semangat',50,80],[3,'Si Rajin',150,85],[4,'Andalan',300,90],[5,'Juara QA 👑',500,95]];
  LVS.forEach(function(L){h+='<div'+(L[0]===d.level.lv?' class="on"':'')+'><span>Lv '+L[0]+' · '+L[1]+(L[0]===d.level.lv?' ✓':'')+'</span><span>'+(L[0]===1?'awal':L[2]+' poin · ach ≥ '+L[3]+'%'+(L[0]===5?' · tanpa ditolak':''))+'</span></div>';});
  h+='</div><p class="lvnote" style="margin-top:10px">Level bisa turun bila rata-rata 30 hari di bawah syarat levelnya.</p>';
  h+='<button class="lvbtn" onclick="pilihKarakter()">'+(d.karakter.dipilih?'Ganti karakter':'Pilih karakter kamu')+'</button><button class="lvbtn gh" onclick="tutupLv()">Tutup</button>';
  lvSheet(h);
}
var PILIH='';
function pilihKarakter(){
  var d=LV.d;if(!d)return;PILIH=d.karakter.dipilih?d.karakter.id:'';
  var h='<h3>Pilih karakter kamu</h3><p class="lvnote">Karakter ikut naik level setiap kamu rajin dan teliti kirim laporan.</p><div class="chg" id="chg">';
  d.pilihan.forEach(function(k){h+='<button type="button" data-id="'+esc(k.id)+'" class="'+(k.id===PILIH?'on':'')+'" onclick="PILIH=this.dataset.id;[].forEach.call(document.querySelectorAll(\'#chg button\'),function(b){b.classList.toggle(\'on\',b.dataset.id===PILIH);})">'+k.emoji+'<small>'+esc(k.nama)+'</small></button>';});
  h+='</div><button class="lvbtn" id="lvSave" onclick="simpanKarakterSaya()">Pakai karakter ini</button><button class="lvbtn gh" onclick="bukaLevel()">Kembali</button>';
  lvSheet(h);
}
function simpanKarakterSaya(){
  if(!PILIH){toast('Pilih salah satu karakter dulu.');return;}
  var b=$('lvSave'),mb=LV.member,id=PILIH;b.disabled=true;b.textContent='Menyimpan…';
  call('simpanKarakter',[mb,id],function(){
    if(LV.member===mb&&LV.d){var k=LV.d.pilihan.filter(function(x){return x.id===id;})[0];if(k)LV.d.karakter={id:k.id,emoji:k.emoji,nama:k.nama,dipilih:true};}
    drawAv();tutupLv();toast('Karakter disimpan.');
  },function(msg){b.disabled=false;b.textContent='Pakai karakter ini';toast(msg);});
}
/* ---------- riwayat member ---------- */
var HIST={member:'',list:null,open:{},show:false};
function loadHist(force){
  if(!S.member){HIST={member:'',list:null,open:{},show:HIST.show};drawHist();return;}
  if(HIST.member===S.member&&HIST.list&&!force){drawHist();return;}
  var mb=S.member;HIST.member=mb;HIST.list=null;drawHist();
  call('riwayatMember',[mb],function(r){if(HIST.member!==mb)return;HIST.list=r;drawHist();},function(){if(HIST.member===mb){HIST.list=[];drawHist();}});
}
function histTotals(x){var q=0,mn=0,lt=0;(x.items||[]).forEach(function(it){q+=n(it.normalQty)+n(it.otQty);mn+=n(it.normalMin);});lt=ltSum(x.lostTimes,false);return {q:q,mn:mn,lt:lt};}
// v6.8: laporan yang ditolak & belum dikirim ulang (7 hari) tampil mencolok di atas form, apa pun tanggal yang dipilih.
function drawTolak(){
  var b=$('tolakBox');if(!b)return;
  var L0=(HIST.member===S.member&&HIST.list)||[],aktif={},buka={};
  L0.forEach(function(x){if(x.status!=='Ditolak')aktif[x.date]=1;});
  L0.forEach(function(x){if(x.status==='Ditolak'&&!aktif[x.date]&&!buka[x.date])buka[x.date]=x;});
  var ks=Object.keys(buka).sort();
  b.innerHTML=ks.map(function(d){var x=buka[d];
    return '<div class="tolakc"><div class="tk">⚠️</div><div class="tt"><b>Laporan '+esc(fmtDate(d))+' DITOLAK</b><small>'+(x.note?'Alasan: '+esc(x.note):'Hubungi leader untuk alasannya.')+(x.leader?' · oleh '+esc(x.leader):'')+'</small><small>Belum dikirim ulang. Laporan ini belum dihitung sampai dikirim ulang.</small>'
      +((x.items&&x.items.length)||(x.lostTimes&&x.lostTimes.length)?'<button class="tbtn" onclick="pakaiUlang(\''+esc(x.id)+'\')">Perbaiki &amp; kirim ulang</button>':'')+'</div></div>';
  }).join('');
}
function drawHist(){
  drawTolak();
  var box=$('hist');if(!box)return;
  if(!S.member){box.innerHTML='';return;}
  var L0=HIST.list,h='<button class="hist-t" onclick="HIST.show=!HIST.show;drawHist()"><span>Riwayat saya (7 hari)</span><span class="cnt">'+(L0?L0.length+' kiriman':'memuat…')+'</span>'+IC.chev+'</button>';
  if(HIST.show){
    if(!L0)h+='<div class="empty">Memuat riwayat…</div>';
    else if(!L0.length)h+='<div class="empty">Belum ada kiriman dalam 7 hari terakhir.</div>';
    else L0.forEach(function(x){
      var t=histTotals(x),cls=x.status==='Disetujui'?'ok':(x.status==='Ditolak'?'no':'w'),op=HIST.open[x.id];
      h+='<div class="subrow" style="flex-direction:column;gap:6px"><div style="display:flex;gap:10px;width:100%;align-items:flex-start;cursor:pointer" onclick="HIST.open[\''+esc(x.id)+'\']=!HIST.open[\''+esc(x.id)+'\'];drawHist()">'
        +'<div class="grow"><b>'+esc(fmtDate(x.date))+'</b> • '+(x.items||[]).length+' part • '+fmt(t.q)+' pcs<br><span style="color:var(--muted)">'+fmt(t.mn)+' mnt kerja + '+fmt(t.lt)+' mnt lost time'+(izinMinOf(x.izin)?' • '+esc(izinTeks(x.izin)):'')+' • dikirim '+esc(String(x.sent).slice(11))+'</span>'
        +(x.status==='Ditolak'&&x.note?'<br><span style="color:var(--red-d)">Alasan: '+esc(x.note)+'</span>':'')+'</div>'
        +'<span class="pill '+cls+'">'+esc(x.status)+'</span></div>';
      if(op){
        h+='<div style="width:100%;font-size:12px;color:var(--ink2)">'+(x.items||[]).map(function(it){return '• '+esc(it.part)+' '+esc(it.type&&it.type!=='-'?it.type:'')+(it.mc&&it.mc!=='-'?' ('+esc(it.mc)+')':'')+': '+fmt(n(it.normalQty)+n(it.otQty))+' pcs, '+(it.mcMin!==undefined&&it.mc&&it.mc!=='-'&&n(it.mcMin)+n(it.mcOtMin)?'MC '+fmt(n(it.mcMin)+n(it.mcOtMin))+' mnt':fmt(n(it.normalMin)+n(it.otMin))+' mnt')+(it.oiban?', oiban '+esc(it.oiban):'');}).join('<br>')+(x.op&&(n(x.op.min)||n(x.op.ot))?'<br>• Jaga mesin: '+fmt(n(x.op.min))+' mnt'+(n(x.op.ot)?' + OT '+fmt(n(x.op.ot)):''):'')
          +((x.lostTimes||[]).length?'<br>'+x.lostTimes.map(function(l){return '• '+esc(l.type)+': '+fmt(n(l.minutes))+' mnt'+(isOtLt(l)?' (OT)':'');}).join('<br>'):'')+'</div>';
      }
      if(x.status==='Menunggu')h+='<button class="btn ghost sm-btn" style="margin-top:0" onclick="editKirimanSaya(\''+esc(x.id)+'\')">Edit kiriman ini</button>';
      else if(x.status==='Ditolak')h+='<button class="btn ghost sm-btn" style="margin-top:0" onclick="pakaiUlang(\''+esc(x.id)+'\')">Perbaiki &amp; kirim ulang</button>';
      h+='</div>';
    });
  }
  box.innerHTML=h;
}

/* ---------- picker ---------- */
var pickState=null;
function openPick(title,options,current,onPick){
  pickState={options:options,current:current,onPick:onPick,hl:0};
  $('pickTitle').textContent=title;$('pickQ').value='';
  drawPick();$('pickOv').classList.add('open');
  setTimeout(function(){if(window.matchMedia('(min-width:640px)').matches)$('pickQ').focus();},50);
}
function drawPick(){
  var q=$('pickQ').value.trim().toLowerCase(),h='',nz=function(x){return x.replace(/\b0+(\d)/g,'$1');},list=pickState.options.filter(function(o){return q?!o.head&&nz((o.label+' '+(o.sub||'')).toLowerCase()).indexOf(nz(q))>=0:true;});
  pickState.filtered=list;
  if(!q&&list[0]&&list[0].head)pickState.hl=1;
  list.forEach(function(o,i){if(o.head){h+='<div class="opt-h">'+esc(o.head)+'</div>';return;}h+='<button class="opt'+(o.value===pickState.current?' sel':'')+(i===pickState.hl&&q?' hl':'')+'" onclick="choose('+i+')"><span>'+esc(o.label)+'</span>'+(o.sub?'<small>'+esc(o.sub)+'</small>':'')+'</button>';});
  $('pickList').innerHTML=h||'<div class="empty" style="padding:24px">Tidak ditemukan</div>';
}
function choose(i){var o=pickState.filtered[i];if(o&&o.head)return;closePick();if(o)pickState.onPick(o.value);}
function closePick(){$('pickOv').classList.remove('open');}
$('pickQ').addEventListener('input',function(){pickState.hl=0;drawPick();});
$('pickQ').addEventListener('keydown',function(e){
  if(e.key==='Enter'){e.preventDefault();choose(pickState.hl);}
  else if(e.key==='ArrowDown'){pickState.hl=Math.min(pickState.hl+1,pickState.filtered.length-1);drawPick();}
  else if(e.key==='ArrowUp'){pickState.hl=Math.max(pickState.hl-1,0);drawPick();}
  else if(e.key==='Escape')closePick();
});
function opts(arr){return arr.map(function(v){return {value:v,label:v};});}
function setTgl(v){
  var was=libur();S.date=v;
  if(libur()&&!was){S.lost=S.lost.filter(function(l){return !l.auto;});S.lost.forEach(function(l){l.ot=true;});}
  else if(!libur()&&was&&!S.lost.length&&!S.items.some(function(i){return i.part;}))S.lost=defLost();
  changed(true);render();
}
function pickMember(){if(LOCK)return;openPick('Nama member',opts(M.members),S.member,function(v){S.member=v;saveMember(v);if(helperOf(v))S.lost=S.lost.filter(function(l){return !l.auto;});else if(!S.lost.length&&!S.items.some(function(i){return i.part;}))S.lost=defLost(v);changed(true);render();});}
function pickCat(ix){
  openPick('Kategori',M.categories.map(function(c){return {value:c.name,label:c.name,sub:c.process};}),S.items[ix].category,function(v){
    var it=S.items[ix];if(it.category!==v){it.category=v;it.part='';it.type='';it.mc='';}changed();render();});
}
function pickPart(ix){
  var c=cat(S.items[ix].category);if(!c)return;
  openPick('Part • '+c.name,c.parts.map(function(p){return {value:p.name,label:p.name,sub:p.types.join(' / ')};}),S.items[ix].part,function(v){
    var it=S.items[ix],p=partOf(c,v);it.part=v;it.type=p&&p.types.length===1?p.types[0]:(p&&p.types.indexOf(it.type)>=0?it.type:'');changed();render();});
}
function normPT(x){return String(x||'').toUpperCase().replace(/\*KD/g,'').replace(/[^A-Z0-9]/g,'');}
function mcRuns(list,key){return !!key&&String(list||'').split(/[,;\n]/).some(function(x){return normPT(x)===key;});}
function pickMc(ix){
  var it=S.items[ix],c=cat(it.category),info=c.mcInfo||{},key=it.part?normPT(it.part+(it.type&&it.type!=='-'?it.type:'')):'',pt=it.part+(it.type&&it.type!=='-'?' '+it.type:'');
  var fit=[],alt=[],other=[];
  c.machines.forEach(function(m){
    var f=info[m]||{},sub=[f.main,f.line].filter(Boolean).join(' • ');
    if(mcRuns(f.main,key))fit.push({value:m,label:m,sub:sub+(f.alt?' • bisa ganti '+f.alt:'')});
    else if(mcRuns(f.alt,key))alt.push({value:m,label:m,sub:'Ganti type dari '+(f.main||'-')+(f.line?' • '+f.line:'')});
    else other.push({value:m,label:m,sub:sub+(f.alt?' • bisa ganti '+f.alt:'')});
  });
  var o=[];
  if(fit.length||alt.length){
    if(fit.length)o.push({head:'Mesin untuk '+pt}),o=o.concat(fit);
    if(alt.length)o.push({head:'Bisa dipakai '+pt+' (ganti type)'}),o=o.concat(alt);
    o.push({head:'Mesin lain'});
  }
  o=o.concat(other);
  openPick('MC No • '+c.name,o,it.mc,function(v){S.items[ix].mc=v;changed();render();});
}
function pickLt(ix){
  var g=M.lostGroups||{},order=[],by={},o=[];
  M.lostTypes.forEach(function(t){var k=g[t]||'';if(!by[k]){by[k]=[];order.push(k);}by[k].push({value:t,label:t});});
  order.forEach(function(k){if(k&&order.length>1)o.push({head:k});o=o.concat(by[k]);});
  openPick('Lost time / Another job',o,S.lost[ix].type,function(v){S.lost[ix].type=v;S.lost[ix].auto=false;changed();render();});
}

/* ---------- validation & send ---------- */
function validate(){
  var errs=[],first=null;
  function mark(sel,key,msg,openIx){
    errs.push(msg);
    if(openIx!=null&&!S.items[openIx].open){S.items[openIx].open=true;}
    first=first||{sel:sel,key:key};
  }
  if(!S.date)mark(null,'date','Tanggal belum diisi');
  if(!S.member)mark(null,'member','Nama member belum dipilih');
  var filledItems=S.items.filter(function(it){return it.category||it.part||it.normalQty||it.otQty||it.normalMin||it.otMin||it.mcMin||it.mcOtMin;});
  if(!filledItems.length&&!S.lost.length)errs.push('Isi minimal satu part atau lost time');
  S.items.forEach(function(it,ix){
    if(filledItems.indexOf(it)<0)return;
    var c=cat(it.category),p=partOf(c,it.part),L='Part #'+(ix+1)+': ';
    if(!it.category)mark(ix,'category',L+'kategori belum dipilih',ix);
    else if(!it.part)mark(ix,'part',L+'part belum dipilih',ix);
    else if(p&&p.types.length&&!it.type)mark(ix,'type',L+'type belum dipilih',ix);
    if(c&&c.machines.length&&it.part&&(!it.mc||it.mc==='-'))mark(ix,'mc',L+'MC No belum dipilih',ix);
    if(!n(it.normalQty)&&!n(it.otQty))mark(ix,'normalQty',L+'qty normal atau OT belum diisi',ix);
    var lt9=String(it.lot||'').trim();if(!/^\d{9}$/.test(lt9))mark(ix,'lot',L+(lt9?'Lot harus 9 angka (sekarang '+lt9.length+' angka)':'Lot belum diisi (9 angka)'),ix);
    // Qty dalam pcs harus bilangan bulat. "12.600" terbaca 12,6 pcs, jadi ditolak.
    ['normalQty','otQty'].forEach(function(k){var v=String(it[k]||'').trim();if(v&&!/^\d+$/.test(v))mark(ix,k,L+'qty "'+v+'" harus angka bulat tanpa titik/koma (contoh 12600)',ix);});
    if(isMc(it)){
      if(n(it.normalQty)&&!n(it.mcMin))mark(ix,'mcMin',L+'menit MC jalan (normal) belum diisi',ix);
      if(n(it.otQty)&&!n(it.mcOtMin))mark(ix,'mcOtMin',L+'menit MC jalan (OT) belum diisi',ix);
    } else {
      if(n(it.normalQty)&&!n(it.normalMin))mark(ix,'normalMin',L+'menit normal belum diisi',ix);
      if(n(it.otQty)&&!n(it.otMin))mark(ix,'otMin',L+'menit OT belum diisi',ix);
    }
    var ob=uraiOiban(it.oiban);if(ob.err)mark(ix,'oiban',L+ob.err,ix);
    if(!qtyOk(it)){var qk=qtyCek(it),u=String(it.qtyUlang||'').trim();mark(ix,u!==String(qk.q)?'qtyUlang':'qtyAlasan',L+qk.pct+'% dari standar, tidak mungkin. Cek qty/menit, atau ketik ulang qty + isi alasan',ix);}
    var li=lainIdx(c);if(li>=0&&n(it.ng[li])&&!String(it.ngNote||'').trim()){it.ngOpen=true;mark(ix,'ngNote',L+'NG Lain-lain diisi, tulis catatan jenis NG-nya',ix);}
  });
  var mcF=filledItems.filter(isMc);
  if(mcF.length){
    if(mcF.some(function(i){return n(i.normalQty);})&&!n(S.op.min))mark(null,'opMin','Waktu kerja operator di mesin (normal) belum diisi');
    if(mcF.some(function(i){return n(i.otQty);})&&!n(S.op.ot))mark(null,'opOt','Waktu kerja operator di mesin (OT) belum diisi');
  }
  mcOver(filledItems,S.date).forEach(function(x){var ix=-1;filledItems.forEach(function(it){if(ix<0&&it.mc===x.mc)ix=S.items.indexOf(it);});if(ix>=0)mark(ix,'mcMin',x.msg,ix);else errs.push(x.msg);});
  var ltFirst=null;
  S.lost.forEach(function(l,ix){
    if((!l.type||!n(l.minutes))&&ltFirst==null)ltFirst=ix;
    if(!l.type)errs.push('Lost time #'+(ix+1)+': jenis belum dipilih');
    if(!n(l.minutes))errs.push('Lost time #'+(ix+1)+': menit belum diisi');
  });
  if(libur())filledItems.forEach(function(it){var ix=S.items.indexOf(it),L='Part #'+(ix+1)+': ';if(n(it.normalQty)||n(it.normalMin)||n(it.mcMin))mark(ix,isMc(it)?'mcMin':'normalMin',L+'hari libur, isi hasil dan menit di kolom Lembur (OT)',ix);});
  if(libur())S.lost.forEach(function(l){l.ot=true;});
  if(S.izin&&!bebas()){if(!S.izin.jenis)errs.push('Izin: pilih jenisnya (setengah hari / pulang cepat / datang terlambat / izin keluar)');else if(!(n(S.izin.min)>0))errs.push('Izin: isi berapa menit tidak bekerja');else if(n(S.izin.min)>=M.normalMin)errs.push('Izin '+fmt(n(S.izin.min))+' menit = tidak masuk seharian. Minta leader menandai "Tidak masuk".');}
  var rest=gapMinutes();
  if(!errs.length&&rest>0&&!bebas()){
    if(!S.lost.length)S.lost.push(newLt());
    render();
    var sec=$('ltSec');sec&&sec.scrollIntoView({behavior:'smooth',block:'start'});
    toast('Waktu kerja kurang '+fmt(rest)+' menit dari '+wajib()+'. Isi lost time atau izin untuk sisanya.');
    return null;
  }
  if(errs.length){
    if(first&&first.sel!=null){EDP=first.sel;EDL=null;}else if(!first&&ltFirst!=null){EDL=ltFirst;EDP=null;}
    render();
    if(!first&&ltFirst!=null){var lt=S.lost[ltFirst];first={sel:null,key:!lt.type?'type':'minutes'};}
    if(first){
      var root=first.sel==null?(EDL!=null?$('scrB'):document):$('it'+S.items[first.sel].id);
      var el=root&&root.querySelector('[data-k="'+first.key+'"]');
      if(el){el.classList.add('err');el.scrollIntoView({behavior:'smooth',block:'center'});}
    }
    toast(errs[0]+(errs.length>1?' (+'+(errs.length-1)+' lainnya)':''));
    return null;
  }
  return filledItems;
}
function ngText(it){
  var c=cat(it.category),nm=c?c.ng:[],li=lainIdx(c),bits=[],tot=0;
  it.ng.forEach(function(v,k){if(!n(v))return;tot+=n(v);bits.push((nm[k]||('NG'+(k+1)))+' '+fmt(n(v))+(k===li&&it.ngNote?' ('+it.ngNote+')':''));});
  return tot?'NG '+fmt(tot)+': '+bits.join(', '):'';
}
function openReview(){
  var items=validate();if(!items)return;
  var q=0,m=workMin(),o=workOt(),ng=0,lt=0,rows='';
  items.forEach(function(it){
    var mc=isMc(it),iq=n(it.normalQty)+n(it.otQty),im=mc?n(it.mcMin)+n(it.mcOtMin):n(it.normalMin)+n(it.otMin),ing=it.ng.reduce(function(a,b){return a+n(b);},0),ob=uraiOiban(it.oiban).list.length,nt=ngText(it);
    q+=iq;ng+=ing;
    var info=[it.category,it.mc&&it.mc!=='-'?it.mc:'',fmt(im)+(mc?' menit MC':' menit'),it.lot?'Lot '+it.lot:'',it.oiban?'Oiban '+it.oiban+(ob>1?' ('+ob+')':''):''].filter(Boolean).join(' · ');
    var qk=qtyCek(it);
    rows+='<div class="prow"><div class="tp"><b>'+esc(it.part)+' '+esc(it.type&&it.type!=='-'?it.type:'')+'</b><b>'+fmt(iq)+' pcs</b></div><div class="in2">'+esc(info)+'</div>'+(nt?'<div class="ngl">'+esc(nt)+'</div>':'')+(qk?'<div class="qcl'+(qk.lvl?' w':'')+'">'+(qk.lvl?'⚠️ ':'')+esc(qcTeks(qk))+(qk.lvl===2&&it.qtyAlasan?' · Alasan: '+esc(it.qtyAlasan):'')+'</div>':'')+'</div>';
  });
  if(mcItems().length)rows+='<div class="prow">'+mcBox(S.items,S.date)+'</div>';
  if(mcItems().length)rows+='<div class="prow lost">Waktu operator di mesin: <b>'+fmt(opMin('min'))+' mnt</b>'+(opMin('ot')?' + OT <b>'+fmt(opMin('ot'))+' mnt</b>':'')+' (dibagi ke '+mcItems().length+' MC sesuai menit MC jalan)</div>';
  lt=ltSum(S.lost,false);o+=ltSum(S.lost,true);
  if(izinMin())rows+='<div class="prow lost izr">🕒 '+esc(izinTeks(S.izin))+'. Waktu kerja wajib '+wajib()+' menit.</div>';
  if(S.lost.length)rows+='<div class="prow lost">Lost time: '+S.lost.map(function(l){return esc(l.type)+' '+fmt(n(l.minutes))+(isOtLt(l)?' <b>OT</b>':'')+(l.remarks?' ('+esc(l.remarks)+')':'');}).join(' · ')+'</div>';
  var tot=m+lt;
  var h='<div class="meta"><span><b>'+esc(S.member)+'</b>'+(helperSec()?' · Perbantuan ('+esc(helperSec())+')':'')+(libur()?' · Hari libur (semua OT)':'')+'</span><span>'+esc(new Date(S.date+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</span></div>';
  h+='<div class="tiles"><div class="tile"><small>Hasil</small><b>'+fmt(q)+'</b></div><div class="tile"><small>NG</small><b>'+fmt(ng)+'</b></div>'+(libur()?'<div class="tile '+(!tot&&o>0&&o<=otMaxMin(S.date)?'ok':'w')+'"><small>Menit OT</small><b>'+fmt(o)+'</b></div>':'<div class="tile '+(tot===wajib()||bebas()&&tot<M.normalMin?'ok':'w')+'"><small>Menit</small><b>'+fmt(tot)+'</b></div>')+'</div>';
  if(rows)h+='<div class="plist">'+rows+'</div>';
  var w=[];
  if(tot>wajib())w.push('Menit normal + lost time ('+fmt(tot)+') melebihi waktu kerja '+(izinMin()?wajib()+' menit (480 dikurangi izin)':'normal '+M.normalMin+' menit')+'.');
  if(o>otMaxMin(S.date))w.push('Jam OT ('+fmt(o/60)+') melebihi batas '+fmt(otMaxMin(S.date)/60)+' jam per hari'+(libur()?' libur':'')+'.');
  w=w.concat(lotOibanWarn(items));
  items.forEach(function(it){var qk=qtyCek(it);if(qk&&qk.lvl)w.push(it.part+' '+(it.type&&it.type!=='-'?it.type+' ':'')+(it.mc&&it.mc!=='-'?it.mc+' ':'')+': '+qcTeks(qk)+'. Leader akan cek qty ini satu per satu.');});
  h='<div class="notice" style="margin:0 0 12px">'+IC.warn+'<div><b>Pastikan oiban, lot, serta menit sudah benar.</b> Kamu sering salah loh ya. Hati-hati, periksa kembali. Jika kamu sudah yakin, silakan kirim.</div></div>'+h;
  if(w.length)h+='<div class="warns">'+w.map(function(x){return '<div class="notice">'+IC.warn+'<div>'+esc(x)+' Tetap bisa dikirim bila memang benar.</div></div>';}).join('')+'</div>';
  $('rvTitle').textContent='Hey '+S.member+'!';$('rvBody').innerHTML=h;$('btnConfirm').textContent=S.editId?'Simpan perubahan':'Kirim laporan';$('revOv').classList.add('open');
}
function closeReview(){$('revOv').classList.remove('open');}
var SENDING=false;
function send(){
  if(SENDING)return; // cegah kiriman dobel karena tombol diketuk berkali-kali
  var items=validate();if(!items){closeReview();return;}
  var b=$('btnConfirm');SENDING=true;b.disabled=true;b.innerHTML='<span class="spin"></span> Mengirim…';
  var payload={date:S.date,member:S.member,
    items:items.map(function(it){var o={category:it.category,part:it.part,type:it.type,mc:it.mc,normalQty:it.normalQty,normalMin:it.normalMin,otQty:it.otQty,otMin:it.otMin,lot:it.lot,oiban:it.oiban,ng:it.ng};if(String(it.ngNote||'').trim()&&lainIdx(cat(it.category))>=0&&n(it.ng[lainIdx(cat(it.category))]))o.ngNote=String(it.ngNote).trim();if(isMc(it)){o.mcMin=it.mcMin;o.mcOtMin=it.mcOtMin;}var qk=qtyCek(it);if(qk&&qk.lvl===2){o.qtyUlang=String(it.qtyUlang||'').trim();o.qtyAlasan=String(it.qtyAlasan||'').trim();}return o;}),
    lostTimes:S.lost.map(function(l){var o={type:l.type,minutes:l.minutes,remarks:l.remarks};if(isOtLt(l))o.ot=true;return o;}),replaceId:S.editId||''};
  if(items.some(isMc))payload.op={min:S.op.min,ot:S.op.ot};
  if(izinMin())payload.izin={jenis:S.izin.jenis,min:izinMin(),ket:String(S.izin.ket||'').trim()};
  call('submitReport',[payload],function(r){
    SENDING=false;b.disabled=false;b.textContent='Kirim laporan';closeReview();clearDraft();HIST.member='';
    $('doneMsg').textContent=r.replaced?'Perubahan kiriman '+S.member+' sudah disimpan dan tetap menunggu validasi leader.':r.prod+' part dan '+r.lt+' lost time untuk '+S.member+' sudah terkirim dan menunggu validasi leader. Data masuk ke Dashboard setelah disetujui.';
    tampilPesan(r);
    S.editId='';HIST.list=null;existCache={};
    $('app').style.display='none';$('bar').style.display='none';$('done').style.display='block';window.scrollTo(0,0);
  },function(msg){SENDING=false;b.disabled=false;b.textContent='Kirim laporan';toast('Gagal mengirim: '+msg);});
}
// v6.1/v6.5: pesan setelah kirim. Tema per hari kerja (Senin kehidupan, Selasa semangat, Rabu jenaka,
// Kamis kata bijak, Jumat tebak-tebakan). P + bunga berjatuhan. v7.3: isi dari kamus baru (src/lib/kamus.ts).
var TEMA_IKON={kehidupan:'🌸',semangat:'💪',jenaka:'😄',bijak:'✨',tebak:'🤔'};
function isiPesanHtml(r){
  var h='<div class="ptxt"></div>';
  if(r.jawab&&r.tema==='tebak')h+='<button type="button" class="pbtn">Lihat jawaban 👀</button><div class="pjwb" style="display:none"></div>';
  else if(r.jawab)h+='<div class="pjwb"></div>';
  if(r.sholat)h+='<div class="psh">🕌 <span></span></div>';
  return h;
}
function isiPesanIsi(dp,r){
  dp.querySelector('.ptxt').textContent=r.pesan;
  var j=dp.querySelector('.pjwb');if(j)j.textContent=r.jawab;
  var bt=dp.querySelector('.pbtn');if(bt)bt.addEventListener('click',function(){bt.style.display='none';j.style.display='block';});
  var sh=dp.querySelector('.psh span');if(sh)sh.textContent=r.sholat;
}
function tampilPesan(r){
  var dp=$('donePesan'),fx=$('bungaFx');if(!dp)return;
  if(fx)fx.innerHTML='';
  if(r&&r.ultah){
    dp.className='pantun ultah';dp.innerHTML='<div class="bloom">🎂</div><div class="pult"></div>'+(r.pesan?'<div class="pisi" style="margin-top:10px;font-weight:400;font-style:italic">'+isiPesanHtml(r)+'</div>':'');
    dp.querySelector('.pult').textContent=r.ultah;if(r.pesan)isiPesanIsi(dp,r);dp.style.display='block';balon();return;
  }
  if(!r||!r.pesan){dp.style.display='none';dp.innerHTML='';return;}
  var ik=TEMA_IKON[r.tema]||(r.jk==='L'?'💪':'🌸');
  dp.innerHTML='<div class="bloom">'+ik+'</div>'+isiPesanHtml(r); // judul tema tidak ditampilkan (Anton), cukup isinya
  isiPesanIsi(dp,r);
  dp.className='pantun'+(r.jk==='L'?' lk':'')+(r.tema==='tebak'?' tb':'');dp.style.display='block';
  if(r.jk==='P'&&fx){
    var b=['🌸','🌷','🌺','🌼','💮','🌹'],h='';
    for(var i=0;i<26;i++){h+='<span style="left:'+(Math.random()*96).toFixed(1)+'%;animation-delay:'+(Math.random()*2.5).toFixed(2)+'s;animation-duration:'+(3.5+Math.random()*3).toFixed(2)+'s;font-size:'+(18+Math.random()*18).toFixed(0)+'px">'+b[i%b.length]+'</span>';}
    fx.innerHTML=h;setTimeout(function(){if(fx)fx.innerHTML='';},9000);
  }
}
function newReport(otherMember){
  S=freshState(!otherMember);saveDraft();
  existCache={};var fx0=$('bungaFx');if(fx0)fx0.innerHTML='';$('done').style.display='none';$('app').style.display='block';$('bar').style.display='block';render();window.scrollTo(0,0);
}

/* ---------- init ---------- */
var BASE_URL='';
function withMaster(ok,fail){
  if(window.BOOT&&BOOT.m){var m=BOOT.m;BOOT.m=null;ok(m);return;}
  call('getMasterData',[],ok,fail);
}
function startMember(){
  withMaster(function(m){
    M=m;
    var d=loadDraft();
    S=d||freshState(false);
    if(LOCK&&S.member!==ME.name)S=freshState(false); // draf milik member lain di HP yang sama tidak dipakai
    // draf dari hari sebelumnya: tanggal kembali ke hari ini (kecuali sedang mengedit kiriman lama)
    if(d&&S===d&&!S.editId&&S.savedOn!==M.today&&S.date!==M.today){
      var isi=S.items.some(function(i){return i.part;})||S.lost.some(function(l){return !l.auto;});
      if(!isi)S=freshState(true);else{S.date=M.today;setTimeout(function(){toast('Tanggal diganti ke hari ini. Ubah bila laporan ini untuk tanggal lain.');},600);}
    }
    document.body.classList.add('mem');
    if(ME)$('hLogout').classList.add('on');
    if(LOCK){var ob=document.querySelector('#done .btn.ghost');if(ob)ob.style.display='none';}
    if(d&&(d.items.some(function(i){return i.part;})||d.lost.length))setTimeout(function(){toast('Isian terakhir yang belum terkirim dipulihkan');},300);
    $('bar').style.display='block';render();
  },function(msg){$('app').innerHTML='<div class="loading">Gagal memuat data: '+esc(msg)+'</div>';});
}
function route(page,base){
  BASE_URL=base||'';
  var ml=$('modeLink');
  if(BASE_URL){ml.style.display='inline-block';}
  if(ME&&ME.home&&page!=='leader'){var hl=$('homeLink');hl.href=ME.home;hl.style.display='inline-block';} // admin/leader/manajemen: jalan pulang ke laporan
  if(page==='leader'){
    document.body.classList.add('ldr');
    ml.textContent='Halaman input';ml.href=BASE_URL;
    $('hTitle').textContent='Validasi laporan';$('hSub').textContent='Quality Assurance • Persetujuan laporan member';
    startLeader();
  } else {
    ml.textContent='Leader';ml.href=BASE_URL+'?page=leader';
    if(LOCK)ml.style.display='none';
    startMember();
  }
}
if(window.BOOT&&BOOT.url){
  setTimeout(function(){route(BOOT.page,BOOT.url);},0); // tunggu semua fungsi & variabel leader terdefinisi
} else if(window.google&&google.script&&google.script.url){
  google.script.url.getLocation(function(loc){
    var page=(loc.parameter&&loc.parameter.page)||'';
    call('getScriptUrl',[],function(u){route(page,u);},function(){route(page,'');});
  });
} else {
  route(new URLSearchParams(location.search).get('page')||'', location.pathname);
}

/* ---------- leader ---------- */
var L={name:'',pin:'',tab:'Menunggu',date:'',data:null,sel:{},open:{}};
var LKEY='qa-leader-name';
function startLeader(){
  $('bar').style.display='none';
  withMaster(function(m){M=m;renderLogin();},function(msg){$('app').innerHTML='<div class="loading">Gagal memuat data: '+esc(msg)+'</div>';});
}
function renderLogin(err){
  // Di Vercel leader sudah masuk dengan NIK + PIN (sesi); nama diambil dari sesi, PIN tidak ditanya lagi.
  if(ME&&ME.leader){L.name=ME.name;L.pin='-';if(err){$('app').innerHTML='<div class="loading">'+esc(err)+'</div>';}else loadQueue();return;}
  var saved='';try{saved=localStorage.getItem(LKEY)||'';}catch(e){}
  if(!L.name&&M.leaders.indexOf(saved)>=0)L.name=saved;
  var h='<div class="lg2"><div class="lg2-l"><div class="lg2-t"><div class="k">PT Takai Seiki Indonesia</div><h2>Validasi Laporan <em>Produksi</em></h2><i class="lg2-bar"></i><p>Periksa dan setujui laporan harian member sebelum masuk ke Dashboard.</p></div>'
    +'<div class="lg2-img"><img src="/login-bearing-900.webp" srcset="/login-bearing-480.webp 480w, /login-bearing-900.webp 900w" sizes="(min-width:641px) 360px, 100vw" width="900" height="600" alt="Produk bearing PT Takai Seiki Indonesia" fetchpriority="high" decoding="async"></div></div>'
    +'<div class="lg2-r"><h3>Selamat Datang 👋</h3><p class="s">Masuk sebagai leader untuk memvalidasi laporan</p>';
  if(!M.leaders.length)h+='<div class="notice">'+IC.warn+'<div>Belum ada leader. Isi nama dan PIN di tab <b>Leader</b> (menu Master Data).</div></div>';
  h+='<div class="grid"><div class="f" data-k="lname"><span class="lb">Nama leader</span>'+pickBtn(L.name,'Pilih nama','pickLeader()')+'</div>'
    +'<label class="f"><span class="lb">PIN</span><span class="pinw"><input class="in num" id="lpin" type="password" inputmode="numeric" autocomplete="off" onkeydown="if(event.key===\'Enter\')doLogin()"><button type="button" onclick="var p=$(\'lpin\');p.type=p.type===\'password\'?\'text\':\'password\';this.textContent=p.type===\'password\'?\'Lihat\':\'Sembunyikan\'">Lihat</button></span></label>'
    +(err?'<div class="notice" style="margin-top:0">'+IC.warn+'<div>'+esc(err)+'</div></div>':'')
    +'<button class="btn" id="btnLogin" style="width:100%;justify-content:center" onclick="doLogin()">Masuk <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>'
    +'<div class="ft">© '+new Date().getFullYear()+' PT Takai Seiki Indonesia · Production Monitoring System</div></div></div>';
  $('app').innerHTML=h;
}
function pickLeader(){openPick('Nama leader',opts(M.leaders),L.name,function(v){L.name=v;renderLogin();});}
function doLogin(){
  var pin=$('lpin').value;
  if(!L.name){toast('Pilih nama leader');return;}
  if(!pin){toast('Masukkan PIN');return;}
  var b=$('btnLogin');b.disabled=true;b.innerHTML='<span class="spin"></span> Memeriksa…';
  call('leaderLogin',[L.name,pin],function(){
    L.pin=pin;try{localStorage.setItem(LKEY,L.name);}catch(e){}
    L.date=M.today;loadQueue();
  },function(msg){renderLogin(msg);});
}
function loadQueue(keepSel){
  if(!keepSel)L.sel={};
  $('app').innerHTML=leaderShell('<div class="loading"><div class="spin"></div>Memuat kiriman…</div>');
  if(!L.date)L.date=M.today;
  call('getAntrian',[L.name,L.pin,L.tab,L.date],function(r){L.data=r;renderQueue();},function(msg){toast(msg);renderLogin(msg);});
}
function leaderShell(body){
  var c=L.data?L.data.counts:{};
  var tab=function(k,label){return '<button class="'+(L.tab===k?'on':'')+'" onclick="L.tab=\''+k+'\';loadQueue()">'+label+(c[k]!=null?' '+c[k]:'')+'</button>';};
  return '<div class="lband"><div class="lwho"><span><b>'+esc(L.name)+'</b> · Leader</span>'
    +'<span class="ldate"><button type="button" onclick="geserTgl(-1)" aria-label="Hari sebelumnya">‹</button><label title="Pilih tanggal">📅&nbsp;<b>'+esc(L.date===M.today?'Hari ini':fmtDate(L.date))+'</b><input type="date" value="'+esc(L.date)+'" max="'+esc(M.today)+'" onclick="try{this.showPicker()}catch(e){}" onchange="if(this.value){L.date=this.value;loadQueue()}"></label><button type="button" onclick="geserTgl(1)" '+(L.date>=M.today?'disabled':'')+' aria-label="Hari berikutnya">›</button></span>'
    +'<span style="margin-left:auto;display:flex;gap:14px"><a href="/hari-ini" style="text-decoration:none">Hari Ini &amp; Laporan</a><button class="lnk" onclick="keluar()">Keluar</button></span></div>'
    +'<div class="ltabs">'+tab('Menunggu','Menunggu')+tab('Disetujui','Disetujui')+tab('Ditolak','Ditolak')+'</div></div>'
    +body;
}
// Geser tanggal validasi satu hari (tidak lewat hari ini).
function geserTgl(d){var t=new Date(L.date+'T00:00:00');t.setDate(t.getDate()+d);var v=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);if(v>M.today)return;L.date=v;loadQueue();}
function tglLain(){
  var w=(L.data&&L.data.waitOther)||[],t=(L.data&&L.data.tolakOther)||[],h='';
  var btn=function(x){return '<button class="lnk2" onclick="L.date=\''+x.date+'\';L.tab=\'Menunggu\';loadQueue()">'+esc(fmtDate(x.date))+' ('+x.count+')</button>';};
  if(w.length)h+='<div class="lwarn" style="margin:14px 0 0">Masih ada kiriman <b>Menunggu</b> di tanggal lain: '+w.map(btn).join(' ')+'</div>';
  if(t.length)h+='<div class="lwarn" style="margin:10px 0 0;background:#fff4f4;border-color:#f2c4c4;color:#9b1b1f">Ada yang <b>ditolak & belum kirim ulang</b> di tanggal lain: '+t.map(btn).join(' ')+'</div>';
  return h;
}
function subTotals(s){
  var n=function(v){var x=parseFloat(v);return isNaN(x)?0:x;},q=0,mn=0,ot=0,ng=0,lt=0;
  s.items.forEach(function(it){q+=n(it.normalQty)+n(it.otQty);mn+=n(it.normalMin);ot+=n(it.otMin);(it.ng||[]).forEach(function(v){ng+=n(v);});});
  lt=ltSum(s.lostTimes,false);ot+=ltSum(s.lostTimes,true);
  return {q:q,mn:mn,ot:ot,ng:ng,lt:lt};
}
function fmtDate(d){try{return new Date(d+'T00:00:00').toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'});}catch(e){return d;}}
function inisial(nm){var w=String(nm||'').trim().split(/\s+/);return ((w[0]||'').charAt(0)+(w[1]||'').charAt(0)).toUpperCase()||'?';}
function renderQueue(){
  var list=L.data.list,h=tglLain(),pend=L.tab==='Menunggu',hari=L.date===M.today?'hari ini':fmtDate(L.date);
  // v6.7: yang ditolak tapi belum kirim ulang ikut tampil di tab Menunggu (tidak dihitung sudah kirim).
  var bu=pend?(L.data.belumUlang||[]):[];
  if(bu.length){
    h+='<div class="bulang"><h3>Ditolak, belum kirim ulang <span>('+bu.length+')</span></h3>'+bu.map(function(x){
      return '<div class="bu"><span class="av">'+esc(inisial(x.member))+'</span><div class="grow"><b>'+esc(x.member)+'</b><small>'+(L.date?'':esc(fmtDate(x.date))+' · ')+'Ditolak '+esc(x.leader)+' '+esc(String(x.decided||'').slice(11,16))+(x.note?' · '+esc(x.note):'')+'</small></div><span class="bdg no">Belum kirim ulang</span></div>';
    }).join('')+'</div>';
  }
  if(!list.length){
    if(!bu.length)h+='<div class="card" style="margin-top:14px"><div class="empty" style="padding:28px 0">'+(pend?'Tidak ada kiriman yang menunggu validasi untuk '+esc(hari)+'.':'Belum ada kiriman '+L.tab.toLowerCase()+' untuk '+esc(hari)+'.')+'</div></div>';
  } else {
    if(pend){
      var nok=list.filter(function(s){return !perluCek(s);}).length;
      h+='<div class="lrow"><button class="btn green" '+(nok?'':'disabled')+' onclick="approveAllOk()">Setujui semua yang lengkap ('+nok+')</button></div>';
    } else h+='<div style="height:14px"></div>';
    if(pend){var qf=function(s){return masalah(s).qty.length?0:1;},tl=function(s){return L.date&&s.date<L.date?0:1;};list=list.map(function(s,i){return {s:s,i:i};}).sort(function(a,b){return tl(a.s)-tl(b.s)||qf(a.s)-qf(b.s)||a.i-b.i;}).map(function(x){return x.s;});
      var nQ=list.filter(function(s){return qf(s)===0;}).length;if(nQ)h+='<div class="telat" style="background:#FFF1E6;border-color:#FB923C"><b>📦 '+nQ+' kiriman dengan qty tidak wajar (di atas '+QW()+'% standar)</b><small>Kemungkinan salah ketik qty. Ditaruh paling atas dan tidak ikut "Setujui semua". Cek ke barang / kartu, lalu Edit bila salah.</small></div>';}
    if(pend){var nLot=0,nBaris=0;list.forEach(function(s){var k=(s.cekLot||[]).length;if(k){nLot++;nBaris+=k;}});if(nLot)h+='<div class="telat" style="background:#FFF4E5"><b>🔍 '+nBaris+' lot perlu dicek di '+nLot+' kiriman</b><small>Lot salah awalan/bulan, belum pernah dilaporkan untuk part itu, atau mirip lot lain (kemungkinan salah ketik). Cocokkan dengan kartu lot, lalu Edit bila salah.</small></div>';}
    var nTel=pend&&L.date?list.filter(function(s){return s.date<L.date;}).length:0,sudahJudul=false;
    if(nTel)h+='<div class="telat"><b>⏳ '+nTel+' kiriman dari tanggal sebelumnya belum divalidasi</b><small>Biasanya kiriman ulang setelah ditolak. Mohon divalidasi dulu.</small></div>';
    list.forEach(function(s){
      if(nTel&&!sudahJudul&&s.date>=L.date){sudahJudul=true;h+='<div class="telat2">Kiriman '+esc(hari)+'</div>';}
      var t=subTotals(s),ms=masalah(s),w=ms.list,id=esc(s.id),tot=t.mn+t.lt,open=L.open[s.id]!==undefined?L.open[s.id]:pend;
      var hp=helperOf(s.member),lbr=isLibur(s.date),info=[];if(lbr)info.push('Hari libur: semua kerja dihitung OT, tidak perlu '+M.normalMin+' menit');else if(hp)info.push('Perbantuan dari section '+hp+': menit tidak harus '+M.normalMin);else{var WJ=wajibOf(s);if(izinMinOf(s.izin))info.push('🕒 '+izinTeks(s.izin)+': waktu kerja wajib '+WJ+' menit');if(Math.abs(tot-WJ)>=1&&tot<WJ)info.push('Total menit '+fmt(tot)+', kurang '+fmt(WJ-tot)+' dari '+WJ+' (cek apakah ada kiriman lain hari ini)');}
      var cats={};s.items.forEach(function(it){cats[it.category]=1;});
      var bdg=(pend&&ms.qty.length?'<span class="bdgs"><span class="bdg qx">Qty tidak wajar '+ms.qmax+'%</span>':'')+(pend?(w.length?'<span class="bdg no">'+w.length+' kesalahan</span>':ms.cek.length?'<span class="bdg w">Cek lot</span>':ms.qty.length?'':'<span class="bdg">Lengkap</span>'):(s.status==='Disetujui'?'<span class="bdg">Disetujui</span>':'<span class="bdg no">Ditolak</span>'))+(pend&&ms.qty.length?'</span>':'');
      var sub=(L.date&&s.date===L.date?'':'<b style="color:#9b1b1f">'+esc(fmtDate(s.date))+'</b> · ')+'Kirim '+esc(s.sent.slice(11,16).replace(':','.'))+(Object.keys(cats).length?' · '+esc(Object.keys(cats).join(', ')):'')+' · '+(s.items.length?s.items.length+' part':'hanya lost time');
      var pct=t.q+t.ng>0&&t.ng?(t.ng/(t.q+t.ng)*100).toLocaleString('id-ID',{maximumFractionDigits:2})+'%':'';
      h+='<div class="lc'+(open?' open':'')+'" id="sc'+id+'"><div class="lc-h" onclick="toggleSc(\''+id+'\')"><span class="av">'+esc(inisial(s.member))+'</span><div class="grow"><b>'+esc(s.member)+'</b><small>'+sub+'</small></div>'+bdg+'</div>';
      h+='<div class="st3"><div><small>Hasil</small><b>'+fmt(t.q)+'</b></div><div><small>NG</small><b>'+fmt(t.ng)+(pct?' <em>'+pct+'</em>':'')+'</b></div><div><small>Menit</small><b'+(Math.abs(tot-(hp||lbr?M.normalMin:wajibOf(s)))>=1&&!((hp||lbr)&&tot<M.normalMin)?' class="wc"':'')+'>'+fmt(tot)+(!hp&&!lbr&&izinMinOf(s.izin)?' <em>izin '+fmt(izinMinOf(s.izin))+'</em>':'')+(t.ot?' <em>+OT '+fmt(t.ot)+'</em>':'')+'</b></div></div>';
      if(w.length)h+='<div class="lerr"><b>'+w.length+' kesalahan, cek dulu sebelum disetujui</b><ul style="margin:0;padding:0">'+w.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
      if(pend&&ms.qty.length)h+='<div class="lqty"><b>📦 Qty tidak wajar, cek ke barang / kartu sebelum disetujui</b><ul style="margin:0;padding:0">'+ms.qty.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
      if(pend&&ms.cek.length)h+='<div class="lcek"><b>🔍 Cek lot dengan kartu lot / barang sebelum disetujui</b><ul style="margin:0;padding:0">'+ms.cek.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
      info.forEach(function(x){h+='<div class="lwarn">'+esc(x)+'</div>';});
      if(s.edited)h+='<div class="ldec">Diedit '+esc(s.edited)+'</div>';
      if(!pend)h+='<div class="ldec">'+esc(s.status)+' oleh '+esc(s.leader)+' · '+esc(String(s.decided||'').slice(5,16).replace('-','/'))+(s.note?' · '+esc(s.note):'')+'</div>';
      h+='<div class="lc-d">';
      s.items.forEach(function(it,i){
        var mc=it.mcMin!==undefined&&it.mc&&it.mc!=='-',ob=uraiOiban(it.oiban).list.length,iq=n(it.normalQty)+n(it.otQty),nt=ngText(it),b=ms.bad[i]||{};
        var kv=function(lb,v,isBad){return '<span class="kv'+(isBad?' bad':'')+'"><small>'+lb+'</small>'+esc(v)+'</span>';};
        var qty=(n(it.normalQty)?String(it.normalQty):'')+(n(it.otQty)?(n(it.normalQty)?' + OT ':'OT ')+it.otQty:'');
        h+='<div class="prow"><div class="tp"><b>#'+(i+1)+' '+esc(it.part)+' '+esc(it.type&&it.type!=='-'?it.type:'')+'</b><span><b>'+fmt(iq)+'</b> pcs</span></div><div class="in2">'+esc(it.category)+'</div><div class="kvs">'
          +(it.mc&&it.mc!=='-'?kv('Mesin',it.mc,b.mc):'')
          +(b.lotCek&&!b.lot?'<span class="kv cek"><small>Lot</small>'+esc(it.lot)+' 🔍</span>':kv('Lot',it.lot||'(kosong)',b.lot))
          +kv('Oiban',(it.oiban||'-')+(ob>1?' ('+ob+')':''),b.oiban)
          +(b.qx&&!b.qty?'<span class="kv qx"><small>Qty</small>'+esc(qty||'-')+' ('+b.qx+'%)</span>':kv('Qty',qty||'-',b.qty))
          +(mc?kv('Menit MC',fmt(n(it.mcMin))+(n(it.mcOtMin)?' + OT '+fmt(n(it.mcOtMin)):''),b.mc):kv('Menit',fmt(n(it.normalMin))+(n(it.otMin)?' + OT '+fmt(n(it.otMin)):''),false))
          +'</div>'+(nt?'<div class="ngl">'+esc(nt)+'</div>':'')+'</div>';
      });
      if(mcTot(s.items).length)h+='<div class="prow">'+mcBox(s.items,s.date)+'</div>';
      if(s.op&&(n(s.op.min)||n(s.op.ot)))h+='<div class="prow lost">Waktu operator di mesin: <b>'+fmt(n(s.op.min))+' mnt</b>'+(n(s.op.ot)?' + OT <b>'+fmt(n(s.op.ot))+'</b>':'')+' (satu orang untuk semua MC di atas)</div>';
      if(s.lostTimes.length)h+='<div class="prow lost">Lost time '+fmt(t.lt)+' menit'+(ltSum(s.lostTimes,true)?' + OT '+fmt(ltSum(s.lostTimes,true)):'')+': '+s.lostTimes.map(function(l){return esc(l.type)+' '+fmt(n(l.minutes))+(isOtLt(l)?' <b>OT</b>':'')+(l.remarks?' ('+esc(l.remarks)+')':'');}).join(' · ')+'</div>';
      if(pend)h+='<div class="lacts" style="padding-bottom:0"><button class="btn line" onclick="editOne(\''+id+'\')">Edit kiriman ini</button></div>';
      h+='</div>';
      if(pend)h+='<div class="lacts"><button class="btn main '+(w.length?'grey':'green')+'" onclick="approveOne(\''+id+'\')">Setujui</button><button class="btn line" onclick="toggleSc(\''+id+'\')">'+(open?'Tutup':'Detail')+'</button><button class="btn soft" onclick="rejectOne(\''+id+'\')">Tolak</button></div>';
      else h+='<div class="lacts" style="padding-top:0"><button class="btn line" onclick="toggleSc(\''+id+'\')">'+(open?'Tutup detail':'Lihat detail')+'</button>'+(s.status==='Disetujui'?'<button class="btn soft" onclick="batalSetuju(\''+id+'\')">Batalkan persetujuan</button>':'')+'</div>';
      h+='</div>';
    });
  }
  h+='<div id="ultahL"></div><div id="belum"></div>';
  $('app').innerHTML=leaderShell(h);
  loadBelum();loadUltahL();
}
// v6.4: siapa yang berulang tahun hari ini (hanya tampil saat melihat tanggal hari ini).
var ULTAH=null;
function loadUltahL(){
  var draw=function(list){var b=$('ultahL');if(!b)return;b.innerHTML=(list&&list.length&&(L.date||M.today)===M.today)?'<div class="ultahl">🎂 <b>Ulang tahun hari ini:</b> '+list.map(esc).join(', ')+'. Jangan lupa ucapkan selamat ya! 🎉</div>':'';};
  if(ULTAH){draw(ULTAH);return;}
  call('ultahHariIni',[L.name,L.pin],function(r){ULTAH=r||[];draw(ULTAH);},function(){});
}
// Member yang belum kirim pada tanggal yang dipilih (atau hari ini).
var BELUM={};
function loadBelum(){
  var d=L.date||M.today,box=$('belum');if(!box)return;
  var draw=function(r){var b=$('belum');if(!b||!r)return;
    // v7.0: data = {missing, absen}; leader bisa menandai yang belum kirim sebagai tidak masuk (Cuti/Sakit/Izin/Alpa).
    var list=Array.isArray(r)?r:(r.missing||[]),ab=Array.isArray(r)?[]:(r.absen||[]),h='';
    ABS.list=list;ABS.ab=ab;ABS.d=d;
    if(list.length){
      h+='<div class="missing"><h3>Belum kirim '+(d===M.today?'hari ini':esc(fmtDate(d)))+' <span>('+list.length+')</span></h3><small class="absh">Tekan nama untuk menandai tidak masuk.</small>'+list.map(function(m,i){return '<button class="ch'+(ABS.open===i?' on':'')+'" onclick="bukaAbsen('+i+')">'+esc(m)+'</button>';}).join('');
      if(ABS.open!=null&&list[ABS.open]!=null){
        h+='<div class="absp"><b>'+esc(list[ABS.open])+' tidak masuk karena:</b><div class="absb">'+['Cuti','Sakit','Izin','Alpa'].map(function(a){return '<button class="btn line" onclick="simpanAbsen(\''+a+'\')">'+a+'</button>';}).join('')+'</div><input id="absCat" class="absc" maxlength="200" placeholder="Catatan (boleh kosong)"><button class="lnk2" onclick="bukaAbsen(null)">Tutup</button></div>';
      }
      h+='</div>';
    }
    if(ab.length)h+='<div class="missing absl"><h3>Tidak masuk <span>('+ab.length+')</span></h3>'+ab.map(function(x,i){return '<span class="ch ab">'+esc(x.name)+' · <b>'+esc(x.alasan)+'</b>'+(x.catatan?' ('+esc(x.catatan)+')':'')+' <button class="lnk2" onclick="batalAbsen('+i+')">batal</button></span>';}).join('')+'</div>';
    b.innerHTML=h;
  };
  if(BELUM[d]){draw(BELUM[d]);return;}
  call('belumKirim',[L.name,L.pin,d],function(r){BELUM[d]=r||[];setTimeout(function(){delete BELUM[d];},60000);draw(BELUM[d]);},function(){});
}
var ABS={open:null,list:[],ab:[],d:''};
function bukaAbsen(i){ABS.open=(i===ABS.open?null:i);loadBelum();}
function simpanAbsen(alasan){
  var m=ABS.list[ABS.open],d=ABS.d,c=$('absCat');if(m==null)return;
  call('tandaiTidakMasuk',[L.name,L.pin,d,m,alasan,c?c.value:''],function(){ABS.open=null;delete BELUM[d];loadBelum();toast(m+' ditandai tidak masuk ('+alasan+')');},function(e){alert(e);});
}
function batalAbsen(i){
  var x=ABS.ab[i],d=ABS.d;if(!x)return;
  if(!confirm('Batalkan tanda tidak masuk untuk '+x.name+'?'))return;
  call('batalTidakMasuk',[L.name,L.pin,d,x.name],function(){delete BELUM[d];loadBelum();},function(e){alert(e);});
}
function approveAllOk(){L.sel={};L.data.list.forEach(function(s){if(!perluCek(s))L.sel[s.id]=true;});approveSel();}
function toggleSc(id){var e=$('sc'+id);L.open[id]=!(e&&e.classList.contains('open'));renderQueue();}
// Semua kesalahan satu kiriman: daftar pesan + tanda per baris (lot/qty/oiban/mc) untuk diwarnai merah.
function masalah(s){
  var t=subTotals(s),list=[],bad={},hp=helperOf(s.member),seen={};
  var tandai=function(i,k){(bad[i]=bad[i]||{})[k]=true;};
  s.items.forEach(function(it,i){
    var nm='#'+(i+1)+' '+it.part+(it.mc&&it.mc!=='-'?' '+it.mc:''),lot=String(it.lot||'').trim();
    if(!/^\d{9}$/.test(lot)){tandai(i,'lot');list.push(nm+': Lot "'+lot+'" bukan 9 angka');}
    ['normalQty','otQty'].forEach(function(k){var v=String(it[k]||'').trim();if(v&&!/^\d+$/.test(v)){tandai(i,'qty');list.push(nm+': qty "'+v+'" bukan angka bulat');}});
    var ob=uraiOiban(it.oiban);
    if(ob.err){tandai(i,'oiban');list.push(nm+': '+ob.err);}
    ob.list.forEach(function(o){if(/^\d{4,}$/.test(o)){tandai(i,'oiban');list.push(nm+': oiban "'+o+'" terlalu panjang (2 nomor tergabung?)');}});
    var key=ob.list.slice().sort().join(',');
    if(key&&it.mc&&it.mc!=='-'){if(seen[key]&&seen[key].mc!==it.mc){tandai(i,'oiban');tandai(seen[key].i,'oiban');list.push('Oiban '+it.oiban+' sama persis di '+seen[key].mc+' dan '+it.mc);}else seen[key]={mc:it.mc,i:i};}
  });
  // v7.2: petunjuk lot dari server (lib/lotCheck): err = pasti salah, selain itu perlu dicek (lot baru / mirip lot lain).
  var cek=[];(s.cekLot||[]).forEach(function(c){var it=s.items[c.i]||{},nm='#'+(c.i+1)+' '+(it.part||'')+(it.mc&&it.mc!=='-'?' '+it.mc:'');if(c.err){tandai(c.i,'lot');list.push(nm+': '+c.msg);}else{(bad[c.i]=bad[c.i]||{}).lotCek=true;cek.push(nm+': '+c.msg);}});
  mcOver(s.items,s.date).forEach(function(x){s.items.forEach(function(it,i){if(it.mc===x.mc)tandai(i,'mc');});list.push(x.msg);});
  // v7.5: qty tidak wajar (pcs/jam > batas kuning Master Data), tidak ikut setujui semua.
  var qty=[],qmax=0;s.items.forEach(function(it,i){var c=qtyCek(it);if(!c||!c.lvl)return;(bad[i]=bad[i]||{}).qx=c.pct;qmax=Math.max(qmax,c.pct);qty.push('#'+(i+1)+' '+it.part+(it.type&&it.type!=='-'?' '+it.type:'')+(it.mc&&it.mc!=='-'?' '+it.mc:'')+': '+qcTeks(c)+(it.qtyAlasan?'. Alasan member: "'+it.qtyAlasan+'"':''));});
  if(isLibur(s.date)&&t.mn>0)list.push('Hari libur: ada menit normal '+fmt(t.mn)+', harusnya diisi sebagai OT');
  else if(!hp&&t.mn+t.lt>wajibOf(s))list.push('Menit normal + lost time '+fmt(t.mn+t.lt)+', lebih dari '+wajibOf(s)+(izinMinOf(s.izin)?' (480 dikurangi izin '+fmt(izinMinOf(s.izin))+')':''));
  if(t.ot>otMaxMin(s.date))list.push('OT '+fmt(t.ot/60)+' jam, lewat batas '+fmt(otMaxMin(s.date)/60)+' jam'+(isLibur(s.date)?' (hari libur)':''));
  return {list:list,bad:bad,cek:cek,qty:qty,qmax:qmax};
}
// Kiriman dengan kesalahan atau lot yang perlu dicek tidak ikut "Setujui semua yang lengkap".
function perluCek(s){var m=masalah(s);return m.list.length>0||m.cek.length>0||m.qty.length>0;}
function approveOne(id){
  var s=L.data.list.filter(function(x){return x.id===id;})[0],mm=s?masalah(s):{list:[],cek:[],qty:[]},m=mm.list;
  if(!m.length&&mm.qty.length&&!confirm('Qty kiriman '+s.member+' tidak wajar:\n- '+mm.qty.slice(0,6).join('\n- ')+'\n\nSudah dicek ke barang / kartu dan qty memang benar? Tekan OK untuk setujui. Bila salah, Edit dulu.'))return;
  if(!m.length&&mm.cek.length&&!confirm('Lot kiriman '+s.member+' perlu dicek:\n- '+mm.cek.slice(0,6).join('\n- ')+'\n\nSudah dicocokkan dengan kartu lot dan benar? Tekan OK untuk setujui.'))return;
  if(m.length&&!confirm('Kiriman '+s.member+' masih ada '+m.length+' kesalahan:\n- '+m.slice(0,6).join('\n- ')+(m.length>6?'\n...':'')+'\n\nTetap setujui? Lebih baik Edit atau Tolak dulu.'))return;
  decide([id],'ok','');
}
function selAll(v){L.sel={};if(v)L.data.list.forEach(function(s){if(!perluCek(s))L.sel[s.id]=true;});renderQueue();}
function approveSel(){
  var ids=Object.keys(L.sel).filter(function(k){return L.sel[k];});
  if(!ids.length)return;
  ask({title:'Setujui '+ids.length+' kiriman?',msg:'Datanya akan masuk ke Dashboard dan report.',ok:'Setujui',icon:'ok'},function(){decide(ids,'ok','');});
}
function rejectOne(id){
  var s=(L.data&&L.data.list||[]).filter(function(x){return x.id===id;})[0];
  ask({title:'Tolak kiriman ini?',msg:s?s.member+' • '+fmtDate(s.date):'',ok:'Tolak',danger:true,icon:'warn',input:{label:'Alasan penolakan (akan dilihat member)',placeholder:'Contoh: menit kerja belum sesuai',required:true}},function(note){decide([id],'no',note);});
}
// Batalkan persetujuan: baris di sheet Input dihapus, kiriman kembali Menunggu (bisa diedit leader / dikirim ulang member).
function batalSetuju(id){
  var s=(L.data&&L.data.list||[]).filter(function(x){return x.id===id;})[0];
  ask({title:'Batalkan persetujuan?',msg:(s?s.member+' • '+fmtDate(s.date)+'. ':'')+'Data laporan ini dikeluarkan dari report dan kiriman kembali ke Menunggu, supaya bisa diperbaiki lalu disetujui lagi.',ok:'Batalkan persetujuan',danger:true,icon:'warn',input:{label:'Alasan (opsional, dilihat member)',placeholder:'Contoh: lot 629 JD1 salah',required:false}},function(note){
    toast('Membatalkan persetujuan…');
    call('batalkanSetuju',[L.name,L.pin,id,note||''],function(r){toast('Persetujuan '+(r&&r.member||'')+' dibatalkan, kembali ke Menunggu');loadQueue(true);},function(msg){toast('Gagal: '+msg);});
  });
}
/* ---------- leader: edit kiriman ---------- */
var E=null;
function editOne(id){
  var s=L.data.list.filter(function(x){return x.id===id;})[0];if(!s)return;
  E={id:id,member:s.member,date:s.date,date0:s.date,items:JSON.parse(JSON.stringify(s.items)),lost:JSON.parse(JSON.stringify(s.lostTimes)),op:s.op?{min:s.op.min,ot:s.op.ot}:null};
  E.items.forEach(function(it){it.ng=(it.ng||[]).concat(['','','','','','','','','','']).slice(0,10);});
  renderEdit();$('edOv').classList.add('open');
}
function closeEdit(){$('edOv').classList.remove('open');E=null;}
function edIn(label,val,path,num){
  return '<label class="f"><span class="lb">'+esc(label)+'</span><input class="in'+(num?' num':'')+'"'+(num?' inputmode="decimal"':'')+' value="'+esc(val)+'" oninput="'+path+'=this.value"></label>';
}
function edSel(label,list,val,path,rerender){
  var o=list.slice();if(val&&o.indexOf(val)<0)o.unshift(val);
  return '<label class="f"><span class="lb">'+esc(label)+'</span><select class="in" onchange="'+path+'=this.value'+(rerender?';renderEdit()':'')+'">'
    +(val?'':'<option value="">Pilih…</option>')
    +o.map(function(x){return '<option value="'+esc(x)+'"'+(x===val?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select></label>';
}
function renderEdit(){
  var h='<div class="meta"><span><b>'+esc(E.member)+'</b></span><span>'+esc(fmtDate(E.date))+'</span></div>'
    +'<div class="ed-it"><div class="ed-g"><label class="f"><span class="lb">Tanggal laporan</span><input class="in" type="date" max="'+esc(M.today)+'" value="'+esc(E.date)+'" onchange="if(this.value){E.date=this.value;renderEdit();}"></label></div>'
    +(E.date!==E.date0?'<p class="hint" style="margin:8px 0 0">Tanggal diubah dari '+esc(fmtDate(E.date0))+' ke '+esc(fmtDate(E.date))+'.</p>':'')+'</div>';
  E.items.forEach(function(it,ix){
    var c=cat(it.category),p=partOf(c,it.part),P='E.items['+ix+']';
    h+='<div class="ed-it"><div class="ed-h"><div class="grow"><b>'+esc(it.part)+'</b><small>'+esc(it.category)+'</small></div>'
      +'<button class="icon-btn" title="Hapus part" onclick="E.items.splice('+ix+',1);renderEdit()">'+IC.del+'</button></div><div class="ed-g">'
      +(c?edSel('Part',c.parts.map(function(x){return x.name;}),it.part,P+'.part',true):'')
      +(p&&p.types.length?edSel('Type',p.types,it.type,P+'.type'):'')
      +(c&&c.machines.length?edSel('MC No',['-'].concat(c.machines),it.mc,P+'.mc'):'')
      +edIn('Lot',it.lot,P+'.lot')
      +edIn('Qty normal',it.normalQty,P+'.normalQty',1)+(isMc(it)?edIn('Menit MC jalan normal',it.mcMin,P+'.mcMin',1):edIn('Menit normal',it.normalMin,P+'.normalMin',1))
      +edIn('Qty OT',it.otQty,P+'.otQty',1)+(isMc(it)?edIn('Menit MC jalan OT',it.mcOtMin,P+'.mcOtMin',1):edIn('Menit OT',it.otMin,P+'.otMin',1))
      +edIn('Oiban',it.oiban,P+'.oiban')+'</div><div class="ed-sec">NG (pcs)</div><div class="ed-g">';
    for(var k=0;k<10;k++)h+=edIn((c&&c.ng&&c.ng[k])||('NG'+(k+1)),it.ng[k],P+'.ng['+k+']',1);
    if(lainIdx(c)>=0)h+=edIn('Catatan NG Lain-lain',it.ngNote||'',P+'.ngNote');
    h+='</div></div>';
  });
  if(E.op)h+='<div class="ed-sec">Waktu operator di mesin (dibagi ke tiap MC)</div><div class="ed-it"><div class="ed-g">'+edIn('Normal (menit)',E.op.min,'E.op.min',1)+edIn('OT (menit)',E.op.ot,'E.op.ot',1)+'</div></div>';
  h+='<div class="ed-sec">Lost time / Another job</div>';
  E.lost.forEach(function(l,ix){
    var P='E.lost['+ix+']';
    h+='<div class="ed-it"><div class="ed-g">'+edSel('Jenis',M.lostTypes,l.type,P+'.type')+edIn('Menit',l.minutes,P+'.minutes',1)+edSel('Waktu',['Normal','OT'],isOtLt(l)?'OT':'Normal',P+'.ot')+'</div>'
      +'<div class="ed-h" style="margin:10px 0 0"><div class="grow">'+edIn('Keterangan',l.remarks||'',P+'.remarks')+'</div>'
      +'<button class="icon-btn" title="Hapus" onclick="E.lost.splice('+ix+',1);renderEdit()">'+IC.del+'</button></div></div>';
  });
  h+='<button class="add" style="height:44px" onclick="E.lost.push({type:\'\',minutes:\'\',remarks:\'\'});renderEdit()">'+IC.plus+' Tambah lost time</button>';
  $('edBody').innerHTML=h;
}
function saveEdit(andApprove){
  if(!E.items.length&&!E.lost.length){toast('Laporan tidak boleh kosong');return;}
  for(var i=0;i<E.lost.length;i++){if(!E.lost[i].type||!n(E.lost[i].minutes)){toast('Lost time #'+(i+1)+': jenis dan menit wajib diisi');return;}}
  var id=E.id,b1=$('btnEdSave'),b2=$('btnEdOk');b1.disabled=b2.disabled=true;
  var d={items:E.items,lostTimes:E.lost};if(E.op)d.op=E.op;if(E.date!==E.date0)d.date=E.date;
  call('editKiriman',[L.name,L.pin,id,d],function(){
    b1.disabled=b2.disabled=false;closeEdit();
    if(andApprove)decide([id],'ok','');else{toast('Perubahan disimpan');loadQueue(true);}
  },function(msg){b1.disabled=b2.disabled=false;toast('Gagal menyimpan: '+msg);});
}
function decide(ids,action,note){
  toast(action==='ok'?'Menyimpan persetujuan…':'Menyimpan penolakan…');
  call('putuskan',[L.name,L.pin,ids,action,note],function(r){
    var msg=(action==='ok'?r.ok+' kiriman disetujui dan masuk ke sheet':r.ok+' kiriman ditolak');
    if(r.skip)msg+=' ('+r.skip+' sudah diproses leader lain)';
    if(r.errors.length)msg='Gagal: '+r.errors[0];
    toast(msg);loadQueue();
  });
}
</script>
</body>
</html>
`;
