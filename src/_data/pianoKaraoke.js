// Keep the high-resolution JPEGs out of the initial page load.
const photos = {
  raim: [
    ['raim-photo-1', 1200, 801, 'RAIM за роялем у окна', 'RAIM at a grand piano by the window'],
    ['raim-photo-2', 1200, 1800, 'Портрет RAIM', 'Portrait of RAIM'],
    ['raim-photo-3', 1200, 800, 'RAIM за роялем на сцене', 'RAIM playing a grand piano on stage'],
    ['raim-hero', 1200, 1800, 'RAIM и отражение в зеркале', 'RAIM reflected in a mirror'],
    ['karaoke-hero', 1200, 801, 'RAIM у рояля с микрофоном', 'RAIM at the piano with a microphone'],
  ],
  sergey: [
    ['sergey-01', 1405, 841, 'Сергей за роялем у микрофона', 'Sergey at a grand piano with a microphone'],
    ['sergey-11', 3264, 4928, 'Чёрно-белый портрет Сергея на сцене', 'Black and white portrait of Sergey on stage'],
    ['sergey-22', 1440, 1114, 'Сергей аккомпанирует вокалистке за роялем', 'Sergey accompanying a singer at a grand piano'],
    ['sergey-29', 1333, 2000, 'Сергей у белого рояля', 'Sergey by a white grand piano'],
    ['sergey-23', 1440, 963, 'Сергей поёт и играет на клавишах', 'Sergey singing and playing the keys'],
    ['sergey-21', 1440, 1920, 'Пианист за клавишами, вид сверху', 'A pianist at the keys, seen from above'],
    ['sergey-02', 2048, 1151, 'Сергей в смокинге у окна', 'Sergey in a tuxedo by the window'],
    ['sergey-03', 3648, 5648, 'Сергей в чёрном костюме', 'Sergey in a black suit'],
  ],
};
const media = '/assets/piano/karaoke/';


export default ['ru', 'en'].flatMap(lang => ['raim', 'sergey'].map(id => {
  const en = lang === 'en';
  const name = id === 'raim' ? 'RAIM' : en ? 'Sergey' : 'Сергей';
  const route = artist => (en ? '/en' : '') + '/piano/' + (artist === 'raim' ? 'karaoke' : 'karaoke-sergey') + '/';
  return {
    id, lang, name, path: route(id), other: route(id === 'raim' ? 'sergey' : 'raim'),
    album: media + id + '-photos.zip',
    photos: photos[id].map(([stem, w, h, ru, eng]) => ({
      preview: id === 'raim' ? '/assets/piano/' + stem + '-640.webp' : media + stem + '.webp',
      file: media + stem + '.jpg', w, h, alt: en ? eng : ru,
    })),
    title: en ? 'Piano karaoke with ' + name + ' — Luxury Cover Band' : 'Караоке под рояль ' + (id === 'raim' ? 'с RAIM' : 'с Сергеем') + ' — Luxury Cover Band',
    // The pianist's name keeps the two karaoke pages from sharing one description.
    description: en ? 'Piano karaoke with ' + name + ': sing your song with live piano. Explore the format and discuss your event with Luxury Band.' : 'Караоке под рояль ' + (id === 'raim' ? 'с RAIM' : 'с Сергеем') + ': гости выбирают и поют песни под живое фортепиано. Узнайте, как проходит вечер, и обсудите свою дату с Luxury Band.',
  };
}));
