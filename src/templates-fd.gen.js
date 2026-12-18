export default {"free-design.njk": (function(){function root(env, context, frame, runtime, cb) {
var lineno = 0;
var colno = 0;
var output = "";
try {
var parentTemplate = null;
output += "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " × YOUR_AGENCY_NAME</title>\n<meta name=\"robots\" content=\"noindex,nofollow\">\n<meta name=\"description\" content=\"The kind of work we want to do for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += ".\">\n<meta property=\"og:title\" content=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " × YOUR_AGENCY_NAME\">\n<meta property=\"og:description\" content=\"Making ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " more money with our email marketing system.\">\n<meta name=\"theme-color\" content=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"primary"), env.opts.autoescape);
output += "\">\n<link rel=\"icon\" href=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "favicon"), env.opts.autoescape);
output += "\">\n<link rel=\"apple-touch-icon\" href=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "favicon"), env.opts.autoescape);
output += "\">\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link href=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "fonts_href"), env.opts.autoescape);
output += "\" rel=\"stylesheet\">\n<script>try{if(/[?&]demo\\b/.test(location.search)||window.self!==window.top)document.documentElement.classList.add(\"is-demo\")}catch(e){document.documentElement.classList.add(\"is-demo\")}</script>\n<style>\n:root{--bg:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"background"), env.opts.autoescape);
output += ";--surface:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"surface"), env.opts.autoescape);
output += ";--text:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"text"), env.opts.autoescape);
output += ";--primary:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"primary"), env.opts.autoescape);
output += ";--on-primary:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"on_primary"), env.opts.autoescape);
output += ";--accent:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"accent"), env.opts.autoescape);
output += ";--on-accent:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"on_accent"), env.opts.autoescape);
output += ";\n--font-h:'";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "f")),"heading"), env.opts.autoescape);
output += "',";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "f")),"heading_fallback"), env.opts.autoescape);
output += ";--font-b:'";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "f")),"body"), env.opts.autoescape);
output += "',system-ui,sans-serif;--h-weight:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "f")),"heading_weight"), env.opts.autoescape);
output += ";--h-track:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "f")),"heading_track"), env.opts.autoescape);
output += ";--radius:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "radius"), env.opts.autoescape);
output += ";--muted:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "muted"), env.opts.autoescape);
output += ";--primary-ink:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "primary_ink"), env.opts.autoescape);
output += ";--panel-r:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "panel_r"), env.opts.autoescape);
output += ";";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "pop_vars"), env.opts.autoescape);
output += "color-scheme:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "scheme"), env.opts.autoescape);
output += ";accent-color:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "c")),"primary"), env.opts.autoescape);
output += "}\n";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "css"), env.opts.autoescape);
output += "\n";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "band_css"), env.opts.autoescape);
output += "\n";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "fd_css"), env.opts.autoescape);
output += "\n</style>\n</head>\n";
var macro_t_1 = runtime.makeMacro(
["src", "alt"], 
["cls", "lazy"], 
function (l_src, l_alt, kwargs) {
var callerFrame = frame;
frame = new runtime.Frame();
kwargs = kwargs || {};
if (Object.prototype.hasOwnProperty.call(kwargs, "caller")) {
frame.set("caller", kwargs.caller); }
frame.set("src", l_src);
frame.set("alt", l_alt);
frame.set("cls", Object.prototype.hasOwnProperty.call(kwargs, "cls") ? kwargs["cls"] : "");frame.set("lazy", Object.prototype.hasOwnProperty.call(kwargs, "lazy") ? kwargs["lazy"] : false);var t_2 = "";if(l_src) {
t_2 += "<img class=\"";
t_2 += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "cls"), env.opts.autoescape);
t_2 += "\" src=\"";
t_2 += runtime.suppressValue(l_src, env.opts.autoescape);
t_2 += "\" alt=\"";
t_2 += runtime.suppressValue(l_alt, env.opts.autoescape);
t_2 += "\"";
if(runtime.contextOrFrameLookup(context, frame, "lazy")) {
t_2 += " loading=\"lazy\"";
;
}
t_2 += ">";
;
}
else {
t_2 += "<div class=\"ph-design ";
t_2 += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "cls"), env.opts.autoescape);
t_2 += "\" role=\"img\" aria-label=\"";
t_2 += runtime.suppressValue(l_alt, env.opts.autoescape);
t_2 += " (design coming)\"><span class=\"ph-logo\">";
t_2 += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
t_2 += "</span><span class=\"ph-bar\"></span><span class=\"ph-bar s\"></span><span class=\"ph-img\"></span><span class=\"ph-btn\"></span></div>";
;
}
;
frame = callerFrame;
return new runtime.SafeString(t_2);
});
context.addExport("design");
context.setVariable("design", macro_t_1);
output += "\n";
var macro_t_3 = runtime.makeMacro(
["n"], 
[], 
function (l_n, kwargs) {
var callerFrame = frame;
frame = new runtime.Frame();
kwargs = kwargs || {};
if (Object.prototype.hasOwnProperty.call(kwargs, "caller")) {
frame.set("caller", kwargs.caller); }
frame.set("n", l_n);
var t_4 = "";t_4 += "<svg viewBox=\"0 0 32 32\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">";
if(l_n == "gift") {
t_4 += "<rect x=\"5\" y=\"13\" width=\"22\" height=\"14\" rx=\"2\"/><path d=\"M3.5 9.5h25v4h-25z\"/><path d=\"M16 9.5V27\"/><path d=\"M16 9.5c-2.5-4.5-8-5-8-1.5 0 2 3 1.5 8 1.5zM16 9.5c2.5-4.5 8-5 8-1.5 0 2-3 1.5-8 1.5z\"/>";
;
}
else {
if(l_n == "cycle") {
t_4 += "<path d=\"M25.5 13A10 10 0 0 0 8 9\"/><path d=\"M8 4v5h5\"/><path d=\"M6.5 19A10 10 0 0 0 24 23\"/><path d=\"M24 28v-5h-5\"/><circle cx=\"16\" cy=\"16\" r=\"2.6\" fill=\"currentColor\" stroke=\"none\"/>";
;
}
else {
if(l_n == "money") {
t_4 += "<path d=\"M12.2 5.2h7.6l-2 4.3h-3.6z\"/><path d=\"M13.6 9.5C8.4 12.6 5.5 17.4 5.5 21.3c0 3.7 2.9 5.7 10.5 5.7s10.5-2 10.5-5.7c0-3.9-2.9-8.7-8.1-11.8\"/><path d=\"M18.4 15.6c-.6-.9-1.5-1.3-2.5-1.3-1.4 0-2.4.7-2.4 1.8 0 2.6 5.2 1.4 5.2 4.1 0 1.1-1.1 1.9-2.7 1.9-1.1 0-2.1-.5-2.7-1.4M16 13v1.3M16 21.9v1.3\"/>";
;
}
else {
t_4 += "<rect x=\"3.5\" y=\"6\" width=\"11\" height=\"20\" rx=\"2\"/><rect x=\"17.5\" y=\"6\" width=\"11\" height=\"20\" rx=\"2\"/><path d=\"M6.8 12.5l4.4 4.4M11.2 12.5l-4.4 4.4\"/><path d=\"M20.5 15l2.3 2.3 3.7-4.6\"/>";
;
}
;
}
;
}
t_4 += "</svg>";
;
frame = callerFrame;
return new runtime.SafeString(t_4);
});
context.addExport("icon");
context.setVariable("icon", macro_t_3);
output += "\n";
var macro_t_5 = runtime.makeMacro(
["n"], 
[], 
function (l_n, kwargs) {
var callerFrame = frame;
frame = new runtime.Frame();
kwargs = kwargs || {};
if (Object.prototype.hasOwnProperty.call(kwargs, "caller")) {
frame.set("caller", kwargs.caller); }
frame.set("n", l_n);
var t_6 = "";t_6 += "<svg class=\"art\" viewBox=\"0 0 160 92\" aria-hidden=\"true\">";
if(l_n == "ignored") {
t_6 += "<rect x=\"6\" y=\"6\" width=\"148\" height=\"80\" rx=\"8\" class=\"a-paper\"/><path d=\"M6 20h148\" class=\"a-line\"/><circle cx=\"16\" cy=\"13\" r=\"2.2\" class=\"a-dot\"/><circle cx=\"24\" cy=\"13\" r=\"2.2\" class=\"a-dot\"/><circle cx=\"32\" cy=\"13\" r=\"2.2\" class=\"a-dot\"/><rect x=\"44\" y=\"30\" width=\"72\" height=\"46\" rx=\"6\" class=\"a-card\"/><path d=\"M54 44h40M54 52h30\" class=\"a-line\"/><rect x=\"54\" y=\"60\" width=\"34\" height=\"9\" rx=\"4.5\" class=\"a-soft\"/><circle cx=\"114\" cy=\"31\" r=\"9\" class=\"a-bad\"/><path d=\"M110.5 27.5l7 7M117.5 27.5l-7 7\" class=\"a-badx\"/><path d=\"M132 62l6 16 3-6 6-2z\" class=\"a-cursor\"/>";
;
}
else {
if(l_n == "question") {
t_6 += "<rect x=\"14\" y=\"8\" width=\"96\" height=\"44\" rx=\"12\" class=\"a-card\"/><path d=\"M38 52l-6 12 16-12\" class=\"a-card\"/><text x=\"26\" y=\"36\" class=\"a-q\">?</text><path d=\"M48 24h48M48 34h34\" class=\"a-line\"/><rect x=\"50\" y=\"58\" width=\"44\" height=\"13\" rx=\"6.5\" class=\"a-soft\"/><rect x=\"100\" y=\"58\" width=\"44\" height=\"13\" rx=\"6.5\" class=\"a-pick\"/><rect x=\"50\" y=\"75\" width=\"44\" height=\"13\" rx=\"6.5\" class=\"a-soft\"/><path d=\"M114 64.5l4 4 8-8\" class=\"a-tick\"/>";
;
}
else {
t_6 += "<rect x=\"8\" y=\"16\" width=\"92\" height=\"62\" rx=\"8\" class=\"a-card\"/><path d=\"M8 24l46 30 46-30\" class=\"a-line2\"/><rect x=\"34\" y=\"58\" width=\"40\" height=\"13\" rx=\"3\" class=\"a-pick\"/><text x=\"54\" y=\"67.5\" class=\"a-code\">CODE</text><rect x=\"110\" y=\"8\" width=\"42\" height=\"78\" rx=\"9\" class=\"a-paper\"/><rect x=\"116\" y=\"26\" width=\"30\" height=\"14\" rx=\"6\" class=\"a-soft\"/><rect x=\"116\" y=\"46\" width=\"24\" height=\"12\" rx=\"6\" class=\"a-pick\"/><path d=\"M124 16h14\" class=\"a-line\"/>";
;
}
;
}
t_6 += "</svg>";
;
frame = callerFrame;
return new runtime.SafeString(t_6);
});
context.addExport("art");
context.setVariable("art", macro_t_5);
output += "\n<body data-page=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "page_id"), env.opts.autoescape);
output += "\" data-scheme=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "scheme"), env.opts.autoescape);
output += "\">\n<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\"><filter id=\"ink\" x=\"-5%\" y=\"-5%\" width=\"110%\" height=\"110%\"><feTurbulence type=\"fractalNoise\" baseFrequency=\"1.1\" numOctaves=\"2\" seed=\"4\" result=\"t\"/><feDisplacementMap in=\"SourceGraphic\" in2=\"t\" scale=\"1.5\" xChannelSelector=\"R\" yChannelSelector=\"G\" result=\"d\"/><feGaussianBlur in=\"d\" stdDeviation=\".18\"/></filter>\n<symbol id=\"i-check\" viewBox=\"0 0 20 20\"><path d=\"M4 10.5l4 4 8-9\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></symbol>\n<symbol id=\"i-dash\" viewBox=\"0 0 20 20\"><path d=\"M5 10h10\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></symbol>\n<symbol id=\"i-arrow\" viewBox=\"0 0 20 20\"><path d=\"M4 10h12m-5-5 5 5-5 5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></symbol>\n<symbol id=\"i-play\" viewBox=\"0 0 28 28\"><circle cx=\"14\" cy=\"14\" r=\"12.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\"/><path d=\"M11.5 9.5v9l7-4.5z\" fill=\"currentColor\"/></symbol>\n<symbol id=\"i-x\" viewBox=\"0 0 16 16\"><path d=\"M3 3l10 10M13 3 3 13\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></symbol>\n</svg>\n\n";
if(runtime.contextOrFrameLookup(context, frame, "preview")) {
output += "<div class=\"preview-bar\"><b>Preview, only you see this bar.</b> Free-design page for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += ".</div>";
;
}
output += "\n\n<header class=\"strip";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "band_class"), env.opts.autoescape);
output += "\">\n  <div class=\"lockup";
if(runtime.contextOrFrameLookup(context, frame, "lockup_class")) {
output += " ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "lockup_class"), env.opts.autoescape);
;
}
output += "\"";
if(runtime.contextOrFrameLookup(context, frame, "lockup_bg")) {
output += " style=\"background:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "lockup_bg"), env.opts.autoescape);
output += "\"";
;
}
output += " data-lockup=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "lockup_mode") || "as-stored", env.opts.autoescape);
output += "\"";
if(runtime.contextOrFrameLookup(context, frame, "logo_ink")) {
output += " data-logo-ink=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "logo_ink"), env.opts.autoescape);
output += "\"";
;
}
output += " aria-label=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " and YOUR_AGENCY_NAME\">";
if(runtime.contextOrFrameLookup(context, frame, "logo")) {
output += "<img class=\"lg";
if(runtime.contextOrFrameLookup(context, frame, "lockup_plate")) {
output += " has-plate";
;
}
output += "\"";
if(runtime.contextOrFrameLookup(context, frame, "plate_bg")) {
output += " style=\"background:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "plate_bg"), env.opts.autoescape);
output += "\"";
;
}
output += " src=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "logo"), env.opts.autoescape);
output += "\" alt=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "\">";
;
}
else {
output += "<span class=\"lg-text\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "</span>";
;
}
output += "<span class=\"x\" aria-hidden=\"true\">×</span><img class=\"lg agency-logo\" src=\"/static/agency-lockup.webp\" alt=\"YOUR_AGENCY_NAME\" width=\"340\" height=\"89\"></div>\n</header>\n\n<main class=\"fd\">\n<!-- HERO: headline + sub on the left, the Loom (same video on every page) on the right; stacked on phones -->\n<section class=\"hero fd-hero";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "band_class"), env.opts.autoescape);
output += "\" id=\"top\">\n  <div class=\"wrap hero-grid\">\n    <div class=\"fd-copy\">\n      <h1>";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"headline_h"), env.opts.autoescape);
output += "</h1>\n      <p class=\"for\">";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"sub"), env.opts.autoescape);
output += "</p>\n    </div>\n    <div class=\"fd-vid\">\n      <div class=\"video\">";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"loom")) {
output += "<iframe src=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"loom"), env.opts.autoescape);
output += "\" title=\"A short video from ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"first_name"), env.opts.autoescape);
output += "\" allow=\"fullscreen\" allowfullscreen loading=\"lazy\"></iframe>";
;
}
output += "</div>\n      <div class=\"dontskip\" role=\"note\"><p class=\"ds-h\"><span class=\"ds-e\" aria-hidden=\"true\">⚠️</span> Don't skip the video above <span class=\"ds-e\" aria-hidden=\"true\">⚠️</span></p><p class=\"ds-s\">It breaks down what we made for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " and how it works.</p></div>\n    </div>\n  </div>\n</section>\n\n<!-- NOTE (no photo) -->\n<div class=\"note-zone fd-note\">\n  <div class=\"wrap\">\n    <div class=\"note-wrap\" data-seed=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "page_id"), env.opts.autoescape);
output += "\">\n      <span class=\"tape l\"></span><span class=\"tape r\"></span>\n      <div class=\"paper\" id=\"paper\">\n        <span class=\"hole\" style=\"top:22%\"></span><span class=\"hole\" style=\"top:72%\"></span>\n        <div class=\"hand\" id=\"hand\">\n";
output += runtime.suppressValue(env.getFilter("safe").call(context, runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"note_html")), env.opts.autoescape);
output += "\n        </div>\n      </div>\n    </div>\n  </div>\n</div>\n\n<!-- THE DELIVERABLE: Welcome Email 1 -->\n<section id=\"welcome\" class=\"fd-welcome fd-tint\">\n  <div class=\"wrap\">\n    <h2 class=\"measure\">Here's what we made you</h2>\n    <p class=\"lede lede-stack\"><span class=\"starts\">Email 1 of an 8 email welcome series</span><span class=\"lede-line\">It goes out the moment someone joins your list.</span></p>\n  </div>\n  <div class=\"wrap\" style=\"margin-top:var(--s5)\">\n    <article class=\"email\" id=\"email-1\">\n      <div class=\"copy\">\n        <span class=\"day\">Email 1 of 8 · Right after sign up</span>\n        <h3>The welcome email</h3>\n        <p class=\"role\">This is the first email a new subscriber gets from ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += ". It does three jobs:</p>\n        <ul>\n          <li><svg><use href=\"#i-check\"/></svg><span>Delivers the offer they signed up for, 10% off with code WELCOME10</span></li>\n          <li><svg><use href=\"#i-check\"/></svg><span>Introduces ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " and what makes it different</span></li>\n          <li><svg><use href=\"#i-check\"/></svg><span>Turns new subscribers into first orders</span></li>\n        </ul>\n        <span class=\"remind\">Gives them <code>WELCOME10</code> · 10% off</span>\n      </div>\n      <div class=\"stage\">\n        <p class=\"email-tag\"><span class=\"email-tag-num\">Email 01</span><span class=\"email-tag-meta\">Right after sign up · Welcome</span></p>\n        <div class=\"design capped\">";
output += runtime.suppressValue((lineno = 93, colno = 44, runtime.callWrap(macro_t_1, "design", context, [runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"welcome_img"),"Welcome email 1 design for " + runtime.contextOrFrameLookup(context, frame, "brand"),"",false])), env.opts.autoescape);
output += "<button class=\"btn ghost open\" type=\"button\" aria-expanded=\"false\" style=\"background:var(--bg)\">See more</button></div>\n      </div>\n    </article>\n  </div>\n</section>\n\n<!-- FUNNEL WALKTHROUGH (the owner's flowchart, t522u): fixed for every brand, only the name, logo and colours change. No model call. -->\n<section id=\"funnel\" class=\"fd-funnel fd-deep\" aria-label=\"The system we'd build for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "\">\n  <div class=\"wrap\">\n    <p class=\"fd-kicker\">Completely done for you</p>\n    <h2 class=\"measure\">Here's the email retention system we'll build for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "</h2>\n    <p class=\"lede\">Here's the whole funnel and how it fits together, one step at a time.</p>\n    <ol class=\"fd-ch\">\n      <li class=\"fd-chap\" id=\"ch-capture\">\n        <span class=\"fd-big\" aria-hidden=\"true\">1</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">Capture</span>\n          <h3>Get their email</h3>\n          <p>Visitors from ads, social and search join your list through 3 opt-ins.</p>\n          <div class=\"fd-vis fd-flow\">\n            <ul class=\"fd-chips fd-src\">";
frame = frame.push();
var t_9 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"traffic");
if(t_9) {t_9 = runtime.fromIterator(t_9);
var t_8 = t_9.length;
for(var t_7=0; t_7 < t_9.length; t_7++) {
var t_10 = t_9[t_7];
frame.set("t", t_10);
frame.set("loop.index", t_7 + 1);
frame.set("loop.index0", t_7);
frame.set("loop.revindex", t_8 - t_7);
frame.set("loop.revindex0", t_8 - t_7 - 1);
frame.set("loop.first", t_7 === 0);
frame.set("loop.last", t_7 === t_8 - 1);
frame.set("loop.length", t_8);
output += "<li>";
output += runtime.suppressValue(t_10, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n            <span class=\"fd-arw\" aria-hidden=\"true\">↓</span>\n            <ul class=\"fd-optins\">";
frame = frame.push();
var t_13 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"optins");
if(t_13) {t_13 = runtime.fromIterator(t_13);
var t_12 = t_13.length;
for(var t_11=0; t_11 < t_13.length; t_11++) {
var t_14 = t_13[t_11];
frame.set("o", t_14);
frame.set("loop.index", t_11 + 1);
frame.set("loop.index0", t_11);
frame.set("loop.revindex", t_12 - t_11);
frame.set("loop.revindex0", t_12 - t_11 - 1);
frame.set("loop.first", t_11 === 0);
frame.set("loop.last", t_11 === t_12 - 1);
frame.set("loop.length", t_12);
output += "<li><b class=\"fd-n\">";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += "</b>";
output += runtime.suppressValue(t_14, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n            <span class=\"fd-arw\" aria-hidden=\"true\">↓</span>\n            <span class=\"fd-pill fd-pop\">Email list</span>\n            <p class=\"fd-mini\">The pop up also asks one quick question, so we learn what each person wants.</p>\n          </div>\n        </div>\n      </li>\n      <li class=\"fd-chap\" id=\"ch-split\">\n        <span class=\"fd-big\" aria-hidden=\"true\">2</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">The split</span>\n          <h3>Did they buy yet?</h3>\n          <p>Every subscriber gets the right emails, based on one simple question.</p>\n          <div class=\"fd-vis fd-fork\">\n            <span class=\"fd-q\">Bought yet?</span>\n            <div class=\"fd-branches\">\n              <div class=\"fd-br\"><span class=\"fd-yn\">No</span><span class=\"fd-arw\" aria-hidden=\"true\">↓</span><span class=\"fd-pill\">Before they buy</span></div>\n              <div class=\"fd-br\"><span class=\"fd-yn\">Yes</span><span class=\"fd-arw\" aria-hidden=\"true\">↓</span><span class=\"fd-pill\">After they buy</span></div>\n            </div>\n            <p class=\"fd-stat\"><b>";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"flows"), env.opts.autoescape);
output += "</b> automated flows <span class=\"fd-plus\">+</span> <b>";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"emails"), env.opts.autoescape);
output += "</b> custom emails</p>\n          </div>\n        </div>\n      </li>\n      <li class=\"fd-chap\" id=\"ch-pre\">\n        <span class=\"fd-big\" aria-hidden=\"true\">3</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">Before they buy</span>\n          <h3>";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"preFlows"), env.opts.autoescape);
output += " flows, ";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"preEmails"), env.opts.autoescape);
output += " emails</h3>\n          <p>They turn new subscribers into first orders.</p>\n          <ul class=\"fd-vis fd-counts\">";
frame = frame.push();
var t_17 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"pre");
if(t_17) {t_17 = runtime.fromIterator(t_17);
var t_16 = t_17.length;
for(var t_15=0; t_15 < t_17.length; t_15++) {
var t_18 = t_17[t_15];
frame.set("x", t_18);
frame.set("loop.index", t_15 + 1);
frame.set("loop.index0", t_15);
frame.set("loop.revindex", t_16 - t_15);
frame.set("loop.revindex0", t_16 - t_15 - 1);
frame.set("loop.first", t_15 === 0);
frame.set("loop.last", t_15 === t_16 - 1);
frame.set("loop.length", t_16);
output += "<li><span>";
output += runtime.suppressValue(runtime.memberLookup((t_18),"name"), env.opts.autoescape);
output += "</span><b>";
output += runtime.suppressValue(runtime.memberLookup((t_18),"emails"), env.opts.autoescape);
output += "</b></li>";
;
}
}
frame = frame.pop();
output += "</ul>\n          <p class=\"fd-note-in\">The welcome email you saw above is email 1 of these 8.</p>\n        </div>\n      </li>\n      <li class=\"fd-chap\" id=\"ch-post\">\n        <span class=\"fd-big\" aria-hidden=\"true\">4</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">After they buy</span>\n          <h3>";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"postFlows"), env.opts.autoescape);
output += " flows, ";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"postEmails"), env.opts.autoescape);
output += " emails</h3>\n          <p>They bring buyers back again and again.</p>\n          <ul class=\"fd-vis fd-counts\">";
frame = frame.push();
var t_21 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"post");
if(t_21) {t_21 = runtime.fromIterator(t_21);
var t_20 = t_21.length;
for(var t_19=0; t_19 < t_21.length; t_19++) {
var t_22 = t_21[t_19];
frame.set("x", t_22);
frame.set("loop.index", t_19 + 1);
frame.set("loop.index0", t_19);
frame.set("loop.revindex", t_20 - t_19);
frame.set("loop.revindex0", t_20 - t_19 - 1);
frame.set("loop.first", t_19 === 0);
frame.set("loop.last", t_19 === t_20 - 1);
frame.set("loop.length", t_20);
output += "<li><span>";
output += runtime.suppressValue(runtime.memberLookup((t_22),"name"), env.opts.autoescape);
output += "</span><b>";
output += runtime.suppressValue(runtime.memberLookup((t_22),"emails"), env.opts.autoescape);
output += runtime.suppressValue((runtime.memberLookup((t_22),"plus")?"+":""), env.opts.autoescape);
output += "</b></li>";
;
}
}
frame = frame.pop();
output += "</ul>\n          <div class=\"fd-upsell\">\n            <div class=\"fd-up-txt\"><span class=\"fd-tag\">Add-on</span><h4>One-click upsells</h4><p>Right after checkout they see one more offer. What comes next depends on their answer.</p></div>\n            <div class=\"fd-up-mock\" aria-hidden=\"true\">\n              <div class=\"fd-up-card\"><span class=\"fd-up-k\">Order confirmed</span><b>Wait, one more thing</b><span class=\"fd-up-line\"></span><span class=\"fd-up-line s\"></span><span class=\"fd-up-btns\"><span class=\"fd-up-yes\">Yes, add it</span><span class=\"fd-up-no\">No thanks</span></span></div>\n              <div class=\"fd-up-next\"><span><i>Yes</i> → next offer</span><span><i>No</i> → a different offer</span></div>\n            </div>\n          </div>\n        </div>\n      </li>\n      <li class=\"fd-chap\" id=\"ch-camp\">\n        <span class=\"fd-big\" aria-hidden=\"true\">5</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">Campaigns</span>\n          <h3>12+ campaigns a month</h3>\n          <p>Fresh emails all month long, on a steady calendar.</p>\n          <ul class=\"fd-vis fd-grid3\">";
frame = frame.push();
var t_25 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"campaignTypes");
if(t_25) {t_25 = runtime.fromIterator(t_25);
var t_24 = t_25.length;
for(var t_23=0; t_23 < t_25.length; t_23++) {
var t_26 = t_25[t_23];
frame.set("t", t_26);
frame.set("loop.index", t_23 + 1);
frame.set("loop.index0", t_23);
frame.set("loop.revindex", t_24 - t_23);
frame.set("loop.revindex0", t_24 - t_23 - 1);
frame.set("loop.first", t_23 === 0);
frame.set("loop.last", t_23 === t_24 - 1);
frame.set("loop.length", t_24);
output += "<li>";
output += runtime.suppressValue(t_26, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n          <ul class=\"fd-stats\">";
frame = frame.push();
var t_29 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"campaignStats");
if(t_29) {t_29 = runtime.fromIterator(t_29);
var t_28 = t_29.length;
for(var t_27=0; t_27 < t_29.length; t_27++) {
var t_30 = t_29[t_27];
frame.set("t", t_30);
frame.set("loop.index", t_27 + 1);
frame.set("loop.index0", t_27);
frame.set("loop.revindex", t_28 - t_27);
frame.set("loop.revindex0", t_28 - t_27 - 1);
frame.set("loop.first", t_27 === 0);
frame.set("loop.last", t_27 === t_28 - 1);
frame.set("loop.length", t_28);
output += "<li>";
output += runtime.suppressValue(t_30, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n          <p class=\"fd-mini\">Sent to the right people:</p>\n          <ul class=\"fd-chips fd-muted\">";
frame = frame.push();
var t_33 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"segments");
if(t_33) {t_33 = runtime.fromIterator(t_33);
var t_32 = t_33.length;
for(var t_31=0; t_31 < t_33.length; t_31++) {
var t_34 = t_33[t_31];
frame.set("t", t_34);
frame.set("loop.index", t_31 + 1);
frame.set("loop.index0", t_31);
frame.set("loop.revindex", t_32 - t_31);
frame.set("loop.revindex0", t_32 - t_31 - 1);
frame.set("loop.first", t_31 === 0);
frame.set("loop.last", t_31 === t_32 - 1);
frame.set("loop.length", t_32);
output += "<li>";
output += runtime.suppressValue(t_34, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n        </div>\n      </li>\n      <li class=\"fd-chap\" id=\"ch-result\">\n        <span class=\"fd-big\" aria-hidden=\"true\">6</span>\n        <div class=\"fd-body\">\n          <span class=\"fd-tag\">The result</span>\n          <h3>More money for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "</h3>\n          <p>Every piece works together, all month long.</p>\n          <div class=\"fd-vis fd-chain\">";
frame = frame.push();
var t_37 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"chain");
if(t_37) {t_37 = runtime.fromIterator(t_37);
var t_36 = t_37.length;
for(var t_35=0; t_35 < t_37.length; t_35++) {
var t_38 = t_37[t_35];
frame.set("c", t_38);
frame.set("loop.index", t_35 + 1);
frame.set("loop.index0", t_35);
frame.set("loop.revindex", t_36 - t_35);
frame.set("loop.revindex0", t_36 - t_35 - 1);
frame.set("loop.first", t_35 === 0);
frame.set("loop.last", t_35 === t_36 - 1);
frame.set("loop.length", t_36);
output += "<span class=\"fd-cs\">";
output += runtime.suppressValue(t_38, env.opts.autoescape);
output += "</span><span class=\"fd-sep\" aria-hidden=\"true\"><i class=\"v\">↓</i><i class=\"h\">→</i></span>";
;
}
}
frame = frame.pop();
output += "<span class=\"fd-cs fd-end\">";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"chainEnd"), env.opts.autoescape);
output += "</span></div>\n          <ul class=\"fd-benefits\">";
frame = frame.push();
var t_41 = runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"f")),"benefits");
if(t_41) {t_41 = runtime.fromIterator(t_41);
var t_40 = t_41.length;
for(var t_39=0; t_39 < t_41.length; t_39++) {
var t_42 = t_41[t_39];
frame.set("b", t_42);
frame.set("loop.index", t_39 + 1);
frame.set("loop.index0", t_39);
frame.set("loop.revindex", t_40 - t_39);
frame.set("loop.revindex0", t_40 - t_39 - 1);
frame.set("loop.first", t_39 === 0);
frame.set("loop.last", t_39 === t_40 - 1);
frame.set("loop.length", t_40);
output += "<li><span class=\"fd-ic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">";
if(runtime.memberLookup((t_42),"icon") == "roas") {
output += "<path d=\"M3 6l6 6 4-4 8 8\"/><path d=\"M15 16h6v-6\"/>";
;
}
else {
if(runtime.memberLookup((t_42),"icon") == "cpa") {
output += "<path d=\"M20 12l-8 8-9-9V3h8z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"/>";
;
}
else {
if(runtime.memberLookup((t_42),"icon") == "ltv") {
output += "<path d=\"M4 12a8 8 0 0 1 14-5.3L20 9\"/><path d=\"M20 4v5h-5\"/><path d=\"M20 12a8 8 0 0 1-14 5.3L4 15\"/><path d=\"M4 20v-5h5\"/>";
;
}
else {
if(runtime.memberLookup((t_42),"icon") == "cash") {
output += "<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>";
;
}
else {
if(runtime.memberLookup((t_42),"icon") == "profit") {
output += "<path d=\"M3 18l6-6 4 4 8-8\"/><path d=\"M15 8h6v6\"/>";
;
}
else {
output += "<path d=\"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z\"/><path d=\"M9 12l2 2 4-4\"/>";
;
}
;
}
;
}
;
}
;
}
output += "</svg></span>";
output += runtime.suppressValue(runtime.memberLookup((t_42),"text"), env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n        </div>\n      </li>\n    </ol>\n  </div>\n</section>\n\n<!-- CALCULATOR (same as D100, src/roi.js) -->\n";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "roi_html"), env.opts.autoescape);
output += "\n\n<!-- ABOUT -->\n<section class=\"about fd-tint\" id=\"about\">\n  <div class=\"wrap about-grid\">\n    <div class=\"portrait\">";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"photo")) {
output += "<img src=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"photo"), env.opts.autoescape);
output += "\" alt=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"name"), env.opts.autoescape);
output += "\">";
;
}
else {
output += "<span>Photo of ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"first_name"), env.opts.autoescape);
output += "</span>";
;
}
output += "</div>\n    <div>\n      <h2>Hi, I'm ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"first_name"), env.opts.autoescape);
output += "</h2>\n      <div class=\"offer\"><b>I'd love to partner with you guys.<br><mark class=\"hl\">Confident we'll get you the results you're looking for.</mark></b>\n        <p>We'll run your email and SMS retention engine to turn the traffic and customers you already paid for into more purchases, without spending more on ads.</p></div>\n      <div class=\"copy\">\n        <h3>What I do</h3>\n        <p>I build email and SMS retention systems for ecommerce brands like <strong>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "</strong>. You're already spending money to get customers. My job is to make you more money from every customer who has already bought from you, cut churn, and keep people coming back to your brand.</p>\n        <p>Honestly, my goal is pretty simple: make <strong>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "</strong> something people talk about at the dinner table, in the car, and on the phone with friends.</p>\n        <h3>Why my approach is different</h3>\n        <p>I focus on what really matters, which is knowing your customers better than anyone. I want to show up in their inbox so differently that they wonder if you've been reading their mind.</p>\n        <p>Every email I design and write is custom to you and your customers. Nothing is pulled from a generic template.</p>\n      </div>\n    </div>\n  </div>\n</section>\n\n<!-- CLOSE: inline Calendly (one config constant, FD_BOOK_URL in src/free-design/core.js) -->\n<section class=\"close fd-close\" id=\"claim\">\n  <div class=\"wrap\">\n    <h2 class=\"measure\">";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"first")) {
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"first"), env.opts.autoescape);
output += ", want this built out for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += "?";
;
}
else {
output += "Let's make ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += " <mark class=\"hl\">more money</mark>";
;
}
output += "</h2>\n    <p class=\"sub\">Pick a time that works for you and I'll walk you through how we'd build this out for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += ".</p>\n    <div class=\"fd-cal\"><div class=\"calendly-inline-widget\" data-url=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"book_url"), env.opts.autoescape);
output += "?hide_gdpr_banner=1&primary_color=";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"cal_color"), env.opts.autoescape);
output += "\" style=\"min-width:320px;height:700px\"></div><script src=\"https://assets.calendly.com/assets/external/widget.js\" async></script></div>\n    <p class=\"fd-or\">Or just reply to my email.</p>\n    <a class=\"fd-open\" href=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "fd")),"book_url"), env.opts.autoescape);
output += "\" target=\"_blank\" rel=\"noopener\" data-track=\"cta_calendly_open\">Open the calendar in a new tab</a>\n  </div>\n</section>\n</main>\n\n<footer class=\"foot\"><div class=\"wrap\"><p class=\"thanks\">Thanks for checking this out.</p><p>Made by ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"name"), env.opts.autoescape);
output += " at YOUR_AGENCY_NAME for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += ". This page is private to you.</p></div></footer>\n\n<div class=\"bar\" id=\"bar\" role=\"complementary\"><span class=\"bar-txt\"><span class=\"bar-q\">Want this built out for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += "?</span></span><a class=\"btn\" href=\"#claim\" data-track=\"cta_bar\">Book a call</a></div>\n\n<div class=\"viewer-wrap\" id=\"viewer\" role=\"dialog\" aria-modal=\"true\" hidden><div class=\"viewer-panel\"><header><div><b id=\"v-title\"></b><span id=\"v-date\"></span></div><button class=\"x\" type=\"button\" aria-label=\"Close\" id=\"v-close\"><svg><use href=\"#i-x\"/></svg></button></header><div class=\"v-body\" id=\"v-body\"></div></div></div>\n\n<script>window.D100={page:\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "page_id"), env.opts.autoescape);
output += "\",brand:\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "\",track:\"\",preview:true};</script>\n<script>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "js"), env.opts.autoescape);
output += "</script>\n<script>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "fd_js"), env.opts.autoescape);
output += "</script>\n</body>\n</html>\n";
if(parentTemplate) {
parentTemplate.rootRenderFunc(env, context, frame, runtime, cb);
} else {
cb(null, output);
}
;
} catch (e) {
  cb(runtime.handleError(e, lineno, colno));
}
}
return {
root: root
};
})()};