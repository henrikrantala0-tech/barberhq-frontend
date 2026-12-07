// avslutning.js — rolig inntoning i seksjon 4 og 5 (07.12.2026). Hver del med klassen .tone tones inn første gang den kommer i
// bildet (opacity + 14 px opp, stil i avslutning.css). Ingenting annet beveger seg.
// Uten IntersectionObserver og ved prefers-reduced-motion settes ikke .tone-klar: da står alt ferdig.
(function(){
  var deler=[].slice.call(document.querySelectorAll('.tone'));
  if(!deler.length||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  // Det som allerede er i bildet eller over det når siden lastes (ny lasting langt nede på siden), står ferdig — ingen blink.
  deler.forEach(function(d){if(d.getBoundingClientRect().top<innerHeight)d.classList.add('inne');});
  document.documentElement.classList.add('tone-klar');
  var io=new IntersectionObserver(function(poster){poster.forEach(function(p){
    if(p.isIntersecting){p.target.classList.add('inne'); io.unobserve(p.target);}});},{threshold:.15,rootMargin:'0px 0px -6% 0px'});
  deler.forEach(function(d){if(!d.classList.contains('inne'))io.observe(d);});
})();
