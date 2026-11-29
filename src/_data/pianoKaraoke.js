export default ['ru', 'en'].flatMap(lang => ['raim', 'sergey'].map(id => {
  const en = lang === 'en';
  const name = id === 'raim' ? 'RAIM TRIGER' : en ? 'Sergey' : 'Сергей';
  const route = artist => (en ? '/en' : '') + '/piano/' + (artist === 'raim' ? 'karaoke' : 'karaoke-sergey') + '/';
  return {
    id, lang, name, path: route(id), other: route(id === 'raim' ? 'sergey' : 'raim'),
    title: en ? 'Piano karaoke with ' + name + ' | Luxury Band' : 'Караоке под рояль ' + (id === 'raim' ? 'с RAIM TRIGER' : 'с Сергеем') + ' | Luxury Band',
    description: en ? 'Sing your song with live piano. Explore the format and discuss your event with Luxury Band.' : 'Гости выбирают и поют песни под живое фортепиано. Узнайте, как проходит вечер, и обсудите свою дату с Luxury Band.',
  };
}));
