export default ['ru', 'en'].flatMap(lang => ['raim', 'sergey'].map(id => {
  const en = lang === 'en';
  const name = id === 'raim' ? 'RAIM' : en ? 'Sergey' : 'Сергей';
  const route = artist => (en ? '/en' : '') + '/piano/' + (artist === 'raim' ? 'karaoke' : 'karaoke-sergey') + '/';
  return {
    id, lang, name, path: route(id), other: route(id === 'raim' ? 'sergey' : 'raim'),
    title: en ? 'Piano karaoke with ' + name + ' — Luxury Cover Band' : 'Караоке под рояль ' + (id === 'raim' ? 'с RAIM' : 'с Сергеем') + ' — Luxury Cover Band',
    // The pianist's name keeps the two karaoke pages from sharing one description.
    description: en ? 'Piano karaoke with ' + name + ': sing your song with live piano. Explore the format and discuss your event with Luxury Band.' : 'Караоке под рояль ' + (id === 'raim' ? 'с RAIM' : 'с Сергеем') + ': гости выбирают и поют песни под живое фортепиано. Узнайте, как проходит вечер, и обсудите свою дату с Luxury Band.',
  };
}));
