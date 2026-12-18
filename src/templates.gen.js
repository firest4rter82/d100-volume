export default {"page.njk": (function(){function root(env, context, frame, runtime, cb) {
var lineno = 0;
var colno = 0;
var output = "";
try {
var parentTemplate = null;
output += "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " Special Package</title>\n<meta name=\"robots\" content=\"noindex,nofollow\">\n<meta name=\"description\" content=\"A private package made for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += " and the ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " team.\">\n<meta property=\"og:title\" content=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += " Special Package\">\n<meta property=\"og:description\" content=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "og_desc"), env.opts.autoescape);
output += "\">\n<meta name=\"theme-color\" content=\"";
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
output += "<div class=\"preview-bar\"><b>Preview, only you see this bar.</b> Missing before sending: ";
output += runtime.suppressValue((runtime.contextOrFrameLookup(context, frame, "missing")?env.getFilter("join").call(context, runtime.contextOrFrameLookup(context, frame, "missing")," · "):"nothing"), env.opts.autoescape);
output += "</div>";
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
if(runtime.contextOrFrameLookup(context, frame, "logo_kind")) {
output += " data-kind=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "logo_kind"), env.opts.autoescape);
output += "\"";
;
}
if(runtime.contextOrFrameLookup(context, frame, "plate_bg") || runtime.contextOrFrameLookup(context, frame, "lockup_filter")) {
output += " style=\"";
if(runtime.contextOrFrameLookup(context, frame, "plate_bg")) {
output += "background:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "plate_bg"), env.opts.autoescape);
output += ";";
;
}
if(runtime.contextOrFrameLookup(context, frame, "lockup_filter")) {
output += "filter:";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "lockup_filter"), env.opts.autoescape);
output += ";";
;
}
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
output += "<span class=\"x\" aria-hidden=\"true\">×</span><img class=\"lg agency-logo\" src=\"/static/agency-lockup.webp\" alt=\"YOUR_AGENCY_NAME\" width=\"340\" height=\"89\"></div>\n";
output += "\n</header>\n\n<main>\n<!-- HERO -->\n<section class=\"hero";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "band_class"), env.opts.autoescape);
output += "\" id=\"top\">\n  <div class=\"wrap hero-grid\">\n    <div>\n      <h1>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "headline_h"), env.opts.autoescape);
output += "</h1>\n      ";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "bullets")),"length")) {
output += "<ul class=\"ticks\">";
frame = frame.push();
var t_9 = runtime.contextOrFrameLookup(context, frame, "bullets");
if(t_9) {t_9 = runtime.fromIterator(t_9);
var t_8 = t_9.length;
for(var t_7=0; t_7 < t_9.length; t_7++) {
var t_10 = t_9[t_7];
frame.set("b", t_10);
frame.set("loop.index", t_7 + 1);
frame.set("loop.index0", t_7);
frame.set("loop.revindex", t_8 - t_7);
frame.set("loop.revindex0", t_8 - t_7 - 1);
frame.set("loop.first", t_7 === 0);
frame.set("loop.last", t_7 === t_8 - 1);
frame.set("loop.length", t_8);
output += "<li><svg><use href=\"#i-check\"/></svg><span>";
output += runtime.suppressValue(t_10, env.opts.autoescape);
output += "</span></li>";
;
}
}
frame = frame.pop();
output += "</ul>";
;
}
output += "\n      <p class=\"for\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "for_h"), env.opts.autoescape);
output += "</p>\n      ";
if(runtime.contextOrFrameLookup(context, frame, "loom_embed")) {
output += "\n      <div class=\"vid-m\">\n      <div class=\"video\"><iframe src=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "loom_embed"), env.opts.autoescape);
output += "\" title=\"Walkthrough video for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += "\" allow=\"fullscreen\" allowfullscreen loading=\"lazy\"></iframe></div>\n      <div class=\"dontskip\" role=\"note\"><p class=\"ds-h\"><span class=\"ds-e\" aria-hidden=\"true\">⚠️</span> Don't skip the video above <span class=\"ds-e\" aria-hidden=\"true\">⚠️</span></p><p class=\"ds-s\">It breaks down everything that's inside and how it works.</p></div>\n      </div>\n      ";
;
}
output += "\n    </div>\n    <div class=\"package";
output += runtime.suppressValue((runtime.contextOrFrameLookup(context, frame, "package_type") == "campaigns_only"?" pk-camps":""), env.opts.autoescape);
output += "\" aria-label=\"A gift package for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += ": ";
output += runtime.suppressValue((runtime.contextOrFrameLookup(context, frame, "package_type") == "campaigns_only"?"products and the first two campaign emails":"products, a pop-up and the first welcome email"), env.opts.autoescape);
output += "\">\n      <div class=\"pk-stage\">\n        ";
if(runtime.contextOrFrameLookup(context, frame, "package_type") == "campaigns_only") {
output += "\n        ";
output += runtime.suppressValue((lineno = 60, colno = 17, runtime.callWrap(macro_t_1, "design", context, [runtime.contextOrFrameLookup(context, frame, "package_c1"),"Campaign email 1 for " + runtime.contextOrFrameLookup(context, frame, "brand"),"pk-card pk-email"])), env.opts.autoescape);
output += "\n        ";
output += runtime.suppressValue((lineno = 61, colno = 17, runtime.callWrap(macro_t_1, "design", context, [runtime.contextOrFrameLookup(context, frame, "package_c2"),"Campaign email 2 for " + runtime.contextOrFrameLookup(context, frame, "brand"),"pk-card pk-email pk-email-r"])), env.opts.autoescape);
output += "\n        ";
;
}
else {
output += "\n        ";
output += runtime.suppressValue((lineno = 63, colno = 17, runtime.callWrap(macro_t_1, "design", context, [runtime.contextOrFrameLookup(context, frame, "package_popup") || runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "popup")),0)),"image"),"Pop-up step 1 for " + runtime.contextOrFrameLookup(context, frame, "brand"),"pk-card pk-popup"])), env.opts.autoescape);
output += "\n        ";
output += runtime.suppressValue((lineno = 64, colno = 17, runtime.callWrap(macro_t_1, "design", context, [runtime.contextOrFrameLookup(context, frame, "package_welcome") || runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "welcome")),0)),"image"),"The first email in " + runtime.contextOrFrameLookup(context, frame, "brand") + "'s welcome series","pk-card pk-email"])), env.opts.autoescape);
output += "\n        ";
;
}
output += "\n        <div class=\"pk-products\">";
frame = frame.push();
var t_13 = runtime.contextOrFrameLookup(context, frame, "hero_products");
if(t_13) {t_13 = runtime.fromIterator(t_13);
var t_12 = t_13.length;
for(var t_11=0; t_11 < t_13.length; t_11++) {
var t_14 = t_13[t_11];
frame.set("p", t_14);
frame.set("loop.index", t_11 + 1);
frame.set("loop.index0", t_11);
frame.set("loop.revindex", t_12 - t_11);
frame.set("loop.revindex0", t_12 - t_11 - 1);
frame.set("loop.first", t_11 === 0);
frame.set("loop.last", t_11 === t_12 - 1);
frame.set("loop.length", t_12);
output += "<img src=\"";
output += runtime.suppressValue(runtime.memberLookup((t_14),"image"), env.opts.autoescape);
output += "\" alt=\"";
output += runtime.suppressValue(runtime.memberLookup((t_14),"title"), env.opts.autoescape);
output += "\" class=\"";
output += runtime.suppressValue((runtime.memberLookup((t_14),"cutout")?"cut":"flat"), env.opts.autoescape);
output += "\">";
;
}
}
frame = frame.pop();
output += "</div>\n        <span class=\"pk-tissue\" aria-hidden=\"true\"></span>\n        <div class=\"pk-box\" aria-hidden=\"true\"><span class=\"pk-ribbon-v\"></span></div>\n        <span class=\"pk-bow\" aria-hidden=\"true\"></span><span class=\"pk-knot\" aria-hidden=\"true\"></span>\n        <span class=\"pk-tag\"><svg class=\"pk-string\" viewBox=\"0 0 60 40\" aria-hidden=\"true\"><path d=\"M2 2 C20 6 30 24 56 30\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.2\"/></svg><span class=\"pk-tag-card\">for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += "</span></span>\n      </div>\n      <div class=\"pk-inside\"><h2 class=\"pk-q\">What's inside?</h2><ul>";
frame = frame.push();
var t_17 = runtime.contextOrFrameLookup(context, frame, "inside_items");
if(t_17) {t_17 = runtime.fromIterator(t_17);
var t_16 = t_17.length;
for(var t_15=0; t_15 < t_17.length; t_15++) {
var t_18 = t_17[t_15];
frame.set("it", t_18);
frame.set("loop.index", t_15 + 1);
frame.set("loop.index0", t_15);
frame.set("loop.revindex", t_16 - t_15);
frame.set("loop.revindex0", t_16 - t_15 - 1);
frame.set("loop.first", t_15 === 0);
frame.set("loop.last", t_15 === t_16 - 1);
frame.set("loop.length", t_16);
output += "<li><span class=\"pk-chk\"><svg><use href=\"#i-check\"/></svg></span>";
output += runtime.suppressValue(t_18, env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul></div>\n    </div>\n  </div>\n</section>\n";
if(runtime.contextOrFrameLookup(context, frame, "loom_embed")) {
output += "\n<!-- DESKTOP VIDEO (t353u/t354u): big centred TV-style screen below the hero, \"Don't skip\" strip attached under it. Hidden below 900px (mobile keeps the in-hero video). -->\n<section class=\"tv-zone\" aria-label=\"Walkthrough video for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += "\">\n  <div class=\"wrap\">\n    <div class=\"tv\">\n      <div class=\"tv-bezel\"><div class=\"tv-screen\"><iframe src=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "loom_embed"), env.opts.autoescape);
output += "\" title=\"Walkthrough video for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += "\" allow=\"fullscreen\" allowfullscreen loading=\"lazy\"></iframe></div></div>\n      <div class=\"dontskip\" role=\"note\"><p class=\"ds-h\"><span class=\"ds-e\" aria-hidden=\"true\">⚠️</span> Don't skip the video above <span class=\"ds-e\" aria-hidden=\"true\">⚠️</span></p><p class=\"ds-s\">It breaks down everything that's inside and how it works.</p></div>\n    </div>\n  </div>\n</section>\n";
;
}
output += "\n\n<!-- NOTE -->\n<div class=\"note-zone\">\n  <div class=\"wrap\">\n    <div class=\"note-wrap\" data-seed=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "page_id"), env.opts.autoescape);
output += "\">\n      <span class=\"tape l\"></span><span class=\"tape r\"></span>\n      ";
if(runtime.contextOrFrameLookup(context, frame, "snap")) {
output += "<figure class=\"snap";
output += runtime.suppressValue((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "snap")),"them")?" them":""), env.opts.autoescape);
output += "\"><img src=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "snap")),"src"), env.opts.autoescape);
output += "\" alt=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "snap")),"alt"), env.opts.autoescape);
output += "\">";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "snap")),"caption")) {
output += "<figcaption>";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "snap")),"caption"), env.opts.autoescape);
output += "</figcaption>";
;
}
output += "</figure>";
;
}
output += "\n      <div class=\"paper\" id=\"paper\">\n        <span class=\"hole\" style=\"top:22%\"></span><span class=\"hole\" style=\"top:72%\"></span>\n        <div class=\"hand\" id=\"hand\">\n";
output += runtime.suppressValue(env.getFilter("safe").call(context, runtime.contextOrFrameLookup(context, frame, "note_html")), env.opts.autoescape);
output += "\n        </div>\n      </div>\n    </div>\n  </div>\n</div>\n\n<!-- GIFT -->\n<section class=\"gift\" id=\"gift\">\n  <div class=\"wrap gift-grid\">\n    <div class=\"head\">\n      <h2>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "headline_h"), env.opts.autoescape);
output += "</h2>\n      <p class=\"lede\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "headline_sub"), env.opts.autoescape);
output += " Book a call or just reply to my email. Here's exactly how it works, step by step.</p>\n      <div class=\"options\">\n        <a class=\"btn\" href=\"#claim\" data-track=\"cta_book\">Book a call</a>\n        <a class=\"btn ghost\" href=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "reply_href"), env.opts.autoescape);
output += "\" data-track=\"cta_reply\">Or just reply to my email</a>\n      </div>\n    </div>\n    <ol class=\"steps\">\n      ";
frame = frame.push();
var t_21 = runtime.contextOrFrameLookup(context, frame, "steps");
if(t_21) {t_21 = runtime.fromIterator(t_21);
var t_20 = t_21.length;
for(var t_19=0; t_19 < t_21.length; t_19++) {
var t_22 = t_21[t_19];
frame.set("s", t_22);
frame.set("loop.index", t_19 + 1);
frame.set("loop.index0", t_19);
frame.set("loop.revindex", t_20 - t_19);
frame.set("loop.revindex0", t_20 - t_19 - 1);
frame.set("loop.first", t_19 === 0);
frame.set("loop.last", t_19 === t_20 - 1);
frame.set("loop.length", t_20);
output += "<li><span class=\"num\">";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += "</span><span class=\"who\"><span class=\"actor a-";
output += runtime.suppressValue(env.getFilter("lower").call(context, runtime.memberLookup((t_22),"who")), env.opts.autoescape);
output += "\">";
output += runtime.suppressValue(runtime.memberLookup((t_22),"who"), env.opts.autoescape);
output += "</span><b>";
output += runtime.suppressValue(runtime.memberLookup((t_22),"title"), env.opts.autoescape);
output += "</b></span><p>";
output += runtime.suppressValue(env.getFilter("safe").call(context, runtime.memberLookup((t_22),"body_html")), env.opts.autoescape);
output += "</p></li>";
;
}
}
frame = frame.pop();
output += "\n    </ol>\n  </div>\n</section>\n\n";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "inc")),"popup")) {
output += "\n<!-- POP-UP -->\n<section id=\"popup\" class=\"contents\">\n  <div class=\"wrap\">\n    <h2 class=\"measure\">Your new 4-step pop up</h2>\n    <p class=\"lede lede-stack\"><span class=\"starts\">Capitalize on your ad spend</span><span class=\"lede-line\">Capture more emails with engaging pop-ups so you make money back from your traffic.</span></p>\n    <div class=\"popups\">\n      ";
frame = frame.push();
var t_25 = runtime.contextOrFrameLookup(context, frame, "popup");
if(t_25) {t_25 = runtime.fromIterator(t_25);
var t_24 = t_25.length;
for(var t_23=0; t_23 < t_25.length; t_23++) {
var t_26 = t_25[t_23];
frame.set("s", t_26);
frame.set("loop.index", t_23 + 1);
frame.set("loop.index0", t_23);
frame.set("loop.revindex", t_24 - t_23);
frame.set("loop.revindex0", t_24 - t_23 - 1);
frame.set("loop.first", t_23 === 0);
frame.set("loop.last", t_23 === t_24 - 1);
frame.set("loop.length", t_24);
output += "<figure>";
output += runtime.suppressValue((lineno = 128, colno = 43, runtime.callWrap(macro_t_1, "design", context, [runtime.memberLookup((t_26),"image"),"Pop-up step " + runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index") + ": " + runtime.memberLookup((t_26),"title"),"",true])), env.opts.autoescape);
output += "<figcaption><b>";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += ". ";
output += runtime.suppressValue(runtime.memberLookup((t_26),"title"), env.opts.autoescape);
output += "</b>";
output += runtime.suppressValue(env.getFilter("safe").call(context, runtime.memberLookup((runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "H")),"popup")),runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index0"))),"body")), env.opts.autoescape);
output += "</figcaption></figure>";
;
}
}
frame = frame.pop();
output += "\n    </div>\n  </div>\n</section>\n\n";
;
}
output += "\n";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "inc")),"welcome")) {
output += "\n<!-- WELCOME -->\n<section id=\"welcome\">\n  <div class=\"wrap\">\n    <h2 class=\"measure\">Your 8 part welcome series</h2>\n    <p class=\"lede lede-stack\"><span class=\"starts\">Starts right after sign up</span><span class=\"lede-line\">One email a day for 8 days. That's the window where a new subscriber is most likely to buy.</span></p>\n  </div>\n  <div class=\"wrap\" style=\"margin-top:var(--s5)\">\n    ";
frame = frame.push();
var t_29 = runtime.contextOrFrameLookup(context, frame, "welcome");
if(t_29) {t_29 = runtime.fromIterator(t_29);
var t_28 = t_29.length;
for(var t_27=0; t_27 < t_29.length; t_27++) {
var t_30 = t_29[t_27];
frame.set("e", t_30);
frame.set("loop.index", t_27 + 1);
frame.set("loop.index0", t_27);
frame.set("loop.revindex", t_28 - t_27);
frame.set("loop.revindex0", t_28 - t_27 - 1);
frame.set("loop.first", t_27 === 0);
frame.set("loop.last", t_27 === t_28 - 1);
frame.set("loop.length", t_28);
output += "\n    <article class=\"email\" id=\"email-";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += "\">\n      <div class=\"copy\">\n        <span class=\"day\">Email ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += " · ";
output += runtime.suppressValue(runtime.memberLookup((t_30),"when"), env.opts.autoescape);
output += "</span>\n        <h3>";
output += runtime.suppressValue(runtime.memberLookup((t_30),"name"), env.opts.autoescape);
output += "</h3>\n        <p class=\"role\">";
output += runtime.suppressValue(env.getFilter("safe").call(context, runtime.memberLookup((runtime.memberLookup((runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "H")),"welcome")),runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index0"))),"role")), env.opts.autoescape);
output += "</p>\n        <ul>";
frame = frame.push();
var t_33 = runtime.memberLookup((t_30),"why");
if(t_33) {t_33 = runtime.fromIterator(t_33);
var t_32 = t_33.length;
for(var t_31=0; t_31 < t_33.length; t_31++) {
var t_34 = t_33[t_31];
frame.set("w", t_34);
frame.set("loop.index", t_31 + 1);
frame.set("loop.index0", t_31);
frame.set("loop.revindex", t_32 - t_31);
frame.set("loop.revindex0", t_32 - t_31 - 1);
frame.set("loop.first", t_31 === 0);
frame.set("loop.last", t_31 === t_32 - 1);
frame.set("loop.length", t_32);
output += "<li><svg><use href=\"#i-check\"/></svg><span>";
output += runtime.suppressValue(t_34, env.opts.autoescape);
output += "</span></li>";
;
}
}
frame = frame.pop();
output += "</ul>\n        ";
if(runtime.memberLookup((t_30),"remind")) {
output += "<span class=\"remind\">Reminds them of <code>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "code"), env.opts.autoescape);
output += "</code>";
if(runtime.contextOrFrameLookup(context, frame, "pct")) {
output += " · ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "pct"), env.opts.autoescape);
output += "% off";
;
}
output += "</span>";
;
}
output += "\n      </div>\n      <div class=\"stage\">\n        <p class=\"email-tag\"><span class=\"email-tag-num\">Email ";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index") < 10) {
output += "0";
;
}
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index"), env.opts.autoescape);
output += "</span><span class=\"email-tag-meta\">";
output += runtime.suppressValue(runtime.memberLookup((t_30),"when"), env.opts.autoescape);
output += " — ";
output += runtime.suppressValue(runtime.memberLookup((t_30),"name"), env.opts.autoescape);
output += "</span></p>\n        <div class=\"design capped\">";
output += runtime.suppressValue((lineno = 153, colno = 44, runtime.callWrap(macro_t_1, "design", context, [runtime.memberLookup((t_30),"image"),"Email " + runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "loop")),"index") + " design: " + runtime.memberLookup((t_30),"name"),"",true])), env.opts.autoescape);
output += "<button class=\"btn ghost open\" type=\"button\" aria-expanded=\"false\" style=\"background:var(--bg)\">See more</button></div>\n      </div>\n    </article>\n    ";
;
}
}
frame = frame.pop();
output += "\n  </div>\n</section>\n\n";
;
}
output += "\n";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "inc")),"campaigns")) {
output += "\n<!-- CAMPAIGNS -->\n<section id=\"campaigns\" class=\"contents";
output += runtime.suppressValue((runtime.contextOrFrameLookup(context, frame, "package_type") == "campaigns_only"?" first-deliverable":""), env.opts.autoescape);
output += "\">\n  <div class=\"wrap\">\n    <h2 class=\"measure camp-h\"><mark class=\"hl\">15 free</mark> campaigns for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "month_name"), env.opts.autoescape);
output += "</h2>\n    <p class=\"lede cadence-intro\">Three campaigns a week, not once a month, not whenever you get to it. A real, consistent cadence that keeps ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += " top of mind so your list actually makes you money.</p>\n    <div class=\"planner\">\n      <div class=\"pl-head\">\n        <div><span class=\"pl-kicker\">Campaign calendar</span><h3 class=\"pl-month\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "month_name"), env.opts.autoescape);
output += " <span>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "year"), env.opts.autoescape);
output += "</span></h3></div>\n        <ul class=\"pl-legend\" aria-label=\"Campaign types\">";
frame = frame.push();
var t_37 = runtime.contextOrFrameLookup(context, frame, "cal_tags");
if(t_37) {t_37 = runtime.fromIterator(t_37);
var t_36 = t_37.length;
for(var t_35=0; t_35 < t_37.length; t_35++) {
var t_38 = t_37[t_35];
frame.set("t", t_38);
frame.set("loop.index", t_35 + 1);
frame.set("loop.index0", t_35);
frame.set("loop.revindex", t_36 - t_35);
frame.set("loop.revindex0", t_36 - t_35 - 1);
frame.set("loop.first", t_35 === 0);
frame.set("loop.last", t_35 === t_36 - 1);
frame.set("loop.length", t_36);
output += "<li><i class=\"tg tg-";
output += runtime.suppressValue(runtime.memberLookup((t_38),"key"), env.opts.autoescape);
output += "\"></i>";
output += runtime.suppressValue(runtime.memberLookup((t_38),"label"), env.opts.autoescape);
output += "</li>";
;
}
}
frame = frame.pop();
output += "</ul>\n      </div>\n      <div class=\"pl-grid\" role=\"grid\" aria-label=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "month_name"), env.opts.autoescape);
output += " campaign calendar\">\n        <div class=\"pl-dow\" role=\"row\">";
frame = frame.push();
var t_41 = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
if(t_41) {t_41 = runtime.fromIterator(t_41);
var t_40 = t_41.length;
for(var t_39=0; t_39 < t_41.length; t_39++) {
var t_42 = t_41[t_39];
frame.set("d", t_42);
frame.set("loop.index", t_39 + 1);
frame.set("loop.index0", t_39);
frame.set("loop.revindex", t_40 - t_39);
frame.set("loop.revindex0", t_40 - t_39 - 1);
frame.set("loop.first", t_39 === 0);
frame.set("loop.last", t_39 === t_40 - 1);
frame.set("loop.length", t_40);
output += "<span role=\"columnheader\">";
output += runtime.suppressValue(t_42, env.opts.autoescape);
output += "</span>";
;
}
}
frame = frame.pop();
output += "</div>\n        ";
frame = frame.push();
var t_45 = runtime.contextOrFrameLookup(context, frame, "cal_cells");
if(t_45) {t_45 = runtime.fromIterator(t_45);
var t_44 = t_45.length;
for(var t_43=0; t_43 < t_45.length; t_43++) {
var t_46 = t_45[t_43];
frame.set("cell", t_46);
frame.set("loop.index", t_43 + 1);
frame.set("loop.index0", t_43);
frame.set("loop.revindex", t_44 - t_43);
frame.set("loop.revindex0", t_44 - t_43 - 1);
frame.set("loop.first", t_43 === 0);
frame.set("loop.last", t_43 === t_44 - 1);
frame.set("loop.length", t_44);
output += "\n          ";
if(runtime.memberLookup((t_46),"camp")) {
output += "\n          <button class=\"pl-day has camp\" type=\"button\" data-img=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"image"), env.opts.autoescape);
output += "\" data-title=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"theme"), env.opts.autoescape);
output += "\" data-date=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"date_label"), env.opts.autoescape);
output += "\"><span class=\"n\">";
output += runtime.suppressValue(runtime.memberLookup((t_46),"day"), env.opts.autoescape);
output += "</span><span class=\"thumb\">";
output += runtime.suppressValue((lineno = 176, colno = 229, runtime.callWrap(macro_t_1, "design", context, [runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"image"),"","",true])), env.opts.autoescape);
output += "</span><span class=\"tt\"><i class=\"tg tg-";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"tag"), env.opts.autoescape);
output += "\"></i>";
output += runtime.suppressValue(runtime.memberLookup((runtime.memberLookup((t_46),"camp")),"theme"), env.opts.autoescape);
output += "</span></button>\n          ";
;
}
else {
output += "<span class=\"pl-day";
output += runtime.suppressValue((!runtime.memberLookup((t_46),"day")?" out":""), env.opts.autoescape);
output += "\"><span class=\"n\">";
output += runtime.suppressValue(runtime.memberLookup((t_46),"day") || "", env.opts.autoescape);
output += "</span></span>";
;
}
output += "\n        ";
;
}
}
frame = frame.pop();
output += "\n      </div>\n      <ol class=\"pl-list\">\n        ";
frame = frame.push();
var t_49 = runtime.contextOrFrameLookup(context, frame, "cal_weeks");
if(t_49) {t_49 = runtime.fromIterator(t_49);
var t_48 = t_49.length;
for(var t_47=0; t_47 < t_49.length; t_47++) {
var t_50 = t_49[t_47];
frame.set("w", t_50);
frame.set("loop.index", t_47 + 1);
frame.set("loop.index0", t_47);
frame.set("loop.revindex", t_48 - t_47);
frame.set("loop.revindex0", t_48 - t_47 - 1);
frame.set("loop.first", t_47 === 0);
frame.set("loop.last", t_47 === t_48 - 1);
frame.set("loop.length", t_48);
output += "<li class=\"pl-week\"><span class=\"pl-wk\">";
output += runtime.suppressValue(runtime.memberLookup((t_50),"label"), env.opts.autoescape);
output += "</span>\n          <ul>";
frame = frame.push();
var t_53 = runtime.memberLookup((t_50),"camps");
if(t_53) {t_53 = runtime.fromIterator(t_53);
var t_52 = t_53.length;
for(var t_51=0; t_51 < t_53.length; t_51++) {
var t_54 = t_53[t_51];
frame.set("cp", t_54);
frame.set("loop.index", t_51 + 1);
frame.set("loop.index0", t_51);
frame.set("loop.revindex", t_52 - t_51);
frame.set("loop.revindex0", t_52 - t_51 - 1);
frame.set("loop.first", t_51 === 0);
frame.set("loop.last", t_51 === t_52 - 1);
frame.set("loop.length", t_52);
output += "<li><button class=\"camp pl-row\" type=\"button\" data-img=\"";
output += runtime.suppressValue(runtime.memberLookup((t_54),"image"), env.opts.autoescape);
output += "\" data-title=\"";
output += runtime.suppressValue(runtime.memberLookup((t_54),"theme"), env.opts.autoescape);
output += "\" data-date=\"";
output += runtime.suppressValue(runtime.memberLookup((t_54),"date_label"), env.opts.autoescape);
output += "\"><span class=\"pl-date\"><b>";
output += runtime.suppressValue(runtime.memberLookup((t_54),"day"), env.opts.autoescape);
output += "</b>";
output += runtime.suppressValue(runtime.memberLookup((t_54),"dow"), env.opts.autoescape);
output += "</span><span class=\"pl-txt\"><span class=\"pl-tag\"><i class=\"tg tg-";
output += runtime.suppressValue(runtime.memberLookup((t_54),"tag"), env.opts.autoescape);
output += "\"></i>";
output += runtime.suppressValue(runtime.memberLookup((t_54),"tag_label"), env.opts.autoescape);
output += "</span><b>";
output += runtime.suppressValue(runtime.memberLookup((t_54),"theme"), env.opts.autoescape);
output += "</b><span class=\"ang\">";
output += runtime.suppressValue(runtime.memberLookup((t_54),"angle"), env.opts.autoescape);
output += "</span></span><span class=\"thumb\">";
output += runtime.suppressValue((lineno = 182, colno = 426, runtime.callWrap(macro_t_1, "design", context, [runtime.memberLookup((t_54),"image"),"","",true])), env.opts.autoescape);
output += "</span></button></li>";
;
}
}
frame = frame.pop();
output += "</ul></li>";
;
}
}
frame = frame.pop();
output += "\n      </ol>\n    </div>\n  </div>\n</section>\n\n";
;
}
output += "\n<!-- CALCULATOR (t57 v230, t461u: one calculator for every package, same inputs, math and copy; built by src/roi.js) -->\n";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "roi_html"), env.opts.autoescape);
output += "\n\n<!-- ABOUT -->\n<section class=\"about\" id=\"about\">\n  <div class=\"wrap about-grid\">\n    <div class=\"portrait\">";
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
output += "</h2>\n      <div class=\"offer\"><b>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "about_offer_h"), env.opts.autoescape);
output += "</b>\n        <p>We'll run your email and SMS retention engine to turn the traffic and customers you already paid for into more purchases, without spending more on ads.</p></div>\n      <div class=\"copy\">\n        <h3>What I do</h3>\n        <p>I build email and SMS retention systems for ecommerce brands like ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += ". You're already spending money to get customers. My job is to make you more money from every customer who has already bought from you, cut churn, and keep people coming back to your brand.</p>\n        <p>Honestly, my goal is pretty simple: make ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += " something people talk about at the dinner table, in the car, and on the phone with friends.</p>\n        <h3>Why my approach is different</h3>\n        <p>I focus on what really matters, which is knowing your customers better than anyone. I want to show up in their inbox so differently that they wonder if you've been reading their mind.</p>\n        <p>Every email I design and write is custom to you and your customers. Nothing is pulled from a generic template.</p>\n      </div>\n    </div>\n  </div>\n</section>\n\n<!-- CLOSE -->\n<section class=\"close\" id=\"claim\">\n  <div class=\"wrap\">\n    <h2 class=\"measure\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "offer_h"), env.opts.autoescape);
output += "</h2>\n    <p class=\"sub\">All the copy, strategy and technical setup, run for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += " ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "free_h"), env.opts.autoescape);
output += ". Book a call or just reply to my email.</p>\n    <div class=\"claim\">\n      <div class=\"reply\">\n        <h3>Just reply</h3>\n        <p>Reply to my email with a yes and I'll take it from there. That's it.</p>\n        <a class=\"btn ghost\" href=\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "reply_href"), env.opts.autoescape);
output += "\" data-track=\"cta_reply\">Reply to ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"first_name"), env.opts.autoescape);
output += "</a>\n      </div>\n      <div class=\"cal-embed\" id=\"calendly\">\n        ";
if(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"calendly_url")) {
output += "\n        <div class=\"calendly-inline-widget\" data-url=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"calendly_url"), env.opts.autoescape);
output += "?hide_gdpr_banner=1&primary_color=";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "primary_hex"), env.opts.autoescape);
output += "\"></div>\n        <script src=\"https://assets.calendly.com/assets/external/widget.js\" async></script>\n        <a class=\"btn ghost cal-open\" href=\"";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"calendly_url"), env.opts.autoescape);
output += "\" target=\"_blank\" rel=\"noopener\" data-track=\"cta_calendly_open\">Open the calendar in a new tab</a>\n        ";
;
}
else {
output += "\n        <div class=\"cal-ph\"><h3>Book a call</h3><p><b style=\"color:var(--ink)\">";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"calendly_title"), env.opts.autoescape);
output += "</b></p><p>";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"calendly_blurb"), env.opts.autoescape);
output += "</p>\n          <a class=\"btn\" href=\"mailto:";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"email"), env.opts.autoescape);
output += "?subject=";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "book_subject"), env.opts.autoescape);
output += "\" data-track=\"cta_book_fallback\">Ask for a time</a>\n          ";
if(runtime.contextOrFrameLookup(context, frame, "preview")) {
output += "<span class=\"ph-tag\">Your Calendly embed replaces this panel once the link is set.</span>";
;
}
output += "</div>\n        ";
;
}
output += "\n      </div>\n    </div>\n  </div>\n</section>\n</main>\n\n<footer class=\"foot\"><div class=\"wrap\"><p class=\"thanks\">Thanks for checking this out, ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "first"), env.opts.autoescape);
output += ".</p><p>Made by ";
output += runtime.suppressValue(runtime.memberLookup((runtime.contextOrFrameLookup(context, frame, "sender")),"name"), env.opts.autoescape);
output += " at YOUR_AGENCY_NAME for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += ". This page is private to you.</p></div></footer>\n\n<div class=\"bar\" id=\"bar\" role=\"complementary\"><span class=\"bar-txt\"><span class=\"bar-q\">Want us to run all of this for ";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bn"), env.opts.autoescape);
output += "?</span><span class=\"bar-pill\">";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "bar_pill"), env.opts.autoescape);
output += "</span></span><a class=\"btn\" href=\"#claim\" data-track=\"cta_bar\">Book a call</a></div>\n\n<div class=\"viewer-wrap\" id=\"viewer\" role=\"dialog\" aria-modal=\"true\" hidden><div class=\"viewer-panel\"><header><div><b id=\"v-title\"></b><span id=\"v-date\"></span></div><button class=\"x\" type=\"button\" aria-label=\"Close\" id=\"v-close\"><svg><use href=\"#i-x\"/></svg></button></header><div class=\"v-body\" id=\"v-body\"></div></div></div>\n\n<script>window.D100={page:\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "page_id"), env.opts.autoescape);
output += "\",brand:\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "brand"), env.opts.autoescape);
output += "\",track:\"";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "track_url"), env.opts.autoescape);
output += "\",preview:";
output += runtime.suppressValue((runtime.contextOrFrameLookup(context, frame, "preview")?"true":"false"), env.opts.autoescape);
output += "};</script>\n<script>";
output += runtime.suppressValue(runtime.contextOrFrameLookup(context, frame, "js"), env.opts.autoescape);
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