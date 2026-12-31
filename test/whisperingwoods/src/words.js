/* Whispering Woods: every word, in English and Spanish. SAY = the lines the story voice records. */
(function () {
  "use strict";
  const PD = (window.PD = window.PD || {});
  PD.WHO = ["fox", "owl", "bunny", "bear", "log", "mbig", "msmall", "bbig", "bsmall"];
  PD.W = {
    en: {
      title: "Whispering Woods", sub: "Sound Seekers", play: "Listen and find", music: "Make music", levels: "Levels", home: "Home", settings: "Settings", help: "How to play", done: "Done", next: "Next", again: "Again", listen: "Listen", hint: "Help me", all: "Hear everyone", stars: "Stars", level: "Level", locked: "Ask a grown-up to open the rest of the woods.",
      fox: "Fox", owl: "Owl", bunny: "Bunny", bear: "Bear", log: "Log", mbig: "Big mushroom", msmall: "Little mushroom", mmid: "Purple mushroom", bbig: "Big bell", bsmall: "Little bell", bteal: "Blue bell", bpink: "Pink bell",
      meet_fox: "This is the fox!", meet_owl: "This is the owl!", meet_bunny: "This is the bunny. Crunch, crunch!", meet_bear: "This is the little blue bear!", meet_log: "This is the log. Knock, knock!", meet_mbig: "The big mushroom sings low.", meet_msmall: "The little mushroom sings high!", meet_bbig: "The big bell rings low.", meet_bsmall: "The little bell rings high!",
      yes_fox: "Yes! It's the fox!", yes_owl: "Yes! It's the owl!", yes_bunny: "Yes! It's the bunny!", yes_bear: "Yes! It's the bear!", yes_log: "Yes! It's the log!", yes_mbig: "Yes! The big mushroom!", yes_msmall: "Yes! The little mushroom!", yes_bbig: "Yes! The big bell!", yes_bsmall: "Yes! The little bell!",
      who: "Listen! Who made that sound?", two: "Now two sounds! Tap them in order.", three: "Three sounds! Tap them in order.", more: "Good! What comes next?", great: "Great listening!", look: "Look for the glow!", try: "Listen one more time.", end: "Five stars! You are a sound seeker!", free: "Tap anything to make music!",
      h1: "Tap the big yellow button to hear a sound.", h2: "Then tap who made it.", h3: "If you need help, tap the magnifying glass. The right one will glow.", h4: "There is no clock, and nobody can lose.",
      voice: "Voices", sfx: "Sounds", tune: "Music", buzz: "Vibrate", calm: "Less motion", about: "Whispering Woods by VICXYKON is a pretend listening game made for fun. No ads, no accounts, and we don't collect your personal information. Purchases go through Google Play, which may also receive technical diagnostic information from its payment library." },
    es: {
      title: "Bosque de susurros", sub: "Buscasonidos", play: "Escucha y busca", music: "Hacer música", levels: "Niveles", home: "Inicio", settings: "Ajustes", help: "Cómo jugar", done: "Listo", next: "Seguir", again: "Otra vez", listen: "Escuchar", hint: "Ayúdame", all: "Oír a todos", stars: "Estrellas", level: "Nivel", locked: "Pídele a un adulto que abra el resto del bosque.",
      fox: "Zorro", owl: "Búho", bunny: "Conejito", bear: "Osito", log: "Tronco", mbig: "Hongo grande", msmall: "Hongo pequeño", mmid: "Hongo morado", bbig: "Campana grande", bsmall: "Campana pequeña", bteal: "Campana azul", bpink: "Campana rosa",
      meet_fox: "¡Este es el zorro!", meet_owl: "¡Este es el búho!", meet_bunny: "Este es el conejito. ¡Cronch, cronch!", meet_bear: "¡Este es el osito azul!", meet_log: "Este es el tronco. ¡Toc, toc!", meet_mbig: "El hongo grande canta grave.", meet_msmall: "¡El hongo pequeño canta agudo!", meet_bbig: "La campana grande suena grave.", meet_bsmall: "¡La campana pequeña suena aguda!",
      yes_fox: "¡Sí! ¡Es el zorro!", yes_owl: "¡Sí! ¡Es el búho!", yes_bunny: "¡Sí! ¡Es el conejito!", yes_bear: "¡Sí! ¡Es el osito!", yes_log: "¡Sí! ¡Es el tronco!", yes_mbig: "¡Sí! ¡El hongo grande!", yes_msmall: "¡Sí! ¡El hongo pequeño!", yes_bbig: "¡Sí! ¡La campana grande!", yes_bsmall: "¡Sí! ¡La campana pequeña!",
      who: "¡Escucha! ¿Quién hizo ese sonido?", two: "¡Ahora dos sonidos! Tócalos en orden.", three: "¡Tres sonidos! Tócalos en orden.", more: "¡Bien! ¿Cuál sigue?", great: "¡Qué buen oído!", look: "¡Busca el brillo!", try: "Escucha una vez más.", end: "¡Cinco estrellas! ¡Qué bien escuchas!", free: "¡Toca lo que quieras para hacer música!",
      h1: "Toca el botón amarillo grande para oír un sonido.", h2: "Luego toca a quien lo hizo.", h3: "Si necesitas ayuda, toca la lupa. El correcto va a brillar.", h4: "No hay reloj y nadie pierde.",
      voice: "Voces", sfx: "Sonidos", tune: "Música", buzz: "Vibrar", calm: "Menos movimiento", about: "Bosque de susurros de VICXYKON es un juego de escuchar, hecho para divertirse. Sin anuncios, sin cuentas, y no recopilamos su información personal. Las compras se hacen con Google Play, que también puede recibir información técnica de diagnóstico de su biblioteca de pagos." }
  };
  PD.SAY = "title music levels locked settings help who two three more great look try end free h1 h2 h3 h4 about".split(" ").concat(PD.WHO.map((k) => "meet_" + k), PD.WHO.map((k) => "yes_" + k));
})();
