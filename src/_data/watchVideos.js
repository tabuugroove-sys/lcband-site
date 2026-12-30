import { readFileSync } from 'node:fs';

const media = JSON.parse(readFileSync(new URL('../../media/lcband-promo-package.json', import.meta.url), 'utf8')).videos;
const performances = [
  {
    slug: 'laz-coco-jambo', mediaSlug: 'interact-laz-coco-jambo', published: '2026-08-28T21:21:56Z',
    ru: {
      title: 'LAZ — Coco Jambo',
      description: 'Фрагмент живого выступления с Coco Jambo, вокалистом LAZ и Luxury Cover Band. Посмотрите запись и обсудите программу с участием LAZ.',
      context: 'В этом фрагменте LAZ исполняет Coco Jambo. На странице вокалиста собраны другие записи и рассказ о его работе. Состав и песни для вашего события согласуем отдельно.',
      relatedUrl: '/vocalists/laz/', relatedLabel: 'Вокалист LAZ: записи и история',
    },
    en: {
      title: 'LAZ — Coco Jambo',
      description: 'A live performance clip of Coco Jambo with vocalist LAZ and Luxury Cover Band. Watch the performance and discuss an event lineup featuring LAZ.',
      context: 'This short clip shows LAZ performing Coco Jambo. His vocalist page has more recordings and background. We agree the lineup and songs for your event separately.',
      relatedUrl: '/en/vocalists/laz/', relatedLabel: 'Meet LAZ and watch more performances',
    },
  },
  {
    slug: 'volare-baskov', mediaSlug: 'live-baskov-lcb', published: '2026-06-15T22:48:59Z',
    ru: {
      title: 'Volare — Николай Басков и Luxury Cover Band',
      description: 'Короткая запись совместного исполнения Volare Николаем Басковым и Luxury Cover Band. Концертный фрагмент продолжительностью около восьми секунд.',
      context: 'В этой короткой записи Николай Басков и Luxury Cover Band исполняют Volare. Участие гостевого артиста в этой записи не означает его участие в стандартной программе группы. Состав на ваше событие обсудим отдельно.',
      relatedUrl: '/#videos', relatedLabel: 'Другие записи Luxury Cover Band',
    },
    en: {
      title: 'Volare — Nikolay Baskov and Luxury Cover Band',
      description: 'A short recording of Volare performed by Nikolay Baskov and Luxury Cover Band. The concert clip runs for approximately eight seconds.',
      context: 'Nikolay Baskov and Luxury Cover Band perform Volare in this short recording. The guest artist appearing in this clip is not part of the band’s standard lineup. Contact us to discuss the performers for your event.',
      relatedUrl: '/en/#videos', relatedLabel: 'More Luxury Cover Band recordings',
    },
  },
  {
    slug: 'perfect', mediaSlug: 'live-perfect', published: '2026-10-30T07:28:28Z',
    ru: {
      title: 'Perfect — живое исполнение Luxury Cover Band',
      description: 'Живая версия Perfect в исполнении Luxury Cover Band: запись около 1 минуты 37 секунд. Послушайте песню и обсудите музыку для первого танца.',
      context: 'Послушайте живую версию Perfect перед выбором песни для первого танца. На свадебной странице — варианты программы и отзыв клиента. Песню, аранжировку и длительность номера согласуем под ваш сценарий.',
      relatedUrl: '/events/wedding/', relatedLabel: 'Музыка для свадьбы и первого танца',
    },
    en: {
      title: 'Perfect — a live performance by Luxury Cover Band',
      description: 'Listen to Luxury Cover Band’s live version of Perfect, approximately 1 minute 37 seconds long, and discuss music for your first dance.',
      context: 'Listen to this live version of Perfect while choosing music for your first dance. Our wedding page has programme options and a client review. We agree the song, arrangement and performance length around your event.',
      relatedUrl: '/en/events/wedding/', relatedLabel: 'Wedding and first-dance music',
    },
  },
  {
    slug: 'cold-heart', mediaSlug: 'promo-cold-heart', published: '2026-11-29T12:22:02Z',
    poster: 'assets/video/posters/promo-cold-heart.jpg',
    ru: {
      title: 'Cold Heart — Luxury Cover Band',
      description: 'Минутное промовидео Luxury Cover Band с песней Cold Heart.',
      context: 'Этот минутный фрагмент можно послушать при выборе музыки для вечеринки. На странице репертуара есть другие песни; сет-лист на ваше событие согласуем отдельно.',
      relatedUrl: '/repertoire/', relatedLabel: 'Репертуар Luxury Cover Band',
    },
    en: {
      title: 'Cold Heart — Luxury Cover Band',
      description: 'A one-minute Luxury Cover Band promo clip featuring Cold Heart.',
      context: 'Listen to this one-minute clip while choosing music for your party. Browse the repertoire for other songs, and we can agree on a set list for your event.',
      relatedUrl: '/en/repertoire/', relatedLabel: 'Browse the Luxury Cover Band repertoire',
    },
  },
  {
    slug: 'shallow', mediaSlug: 'interact-wedding-shallow', published: '2026-11-29T11:14:04Z',
    poster: 'assets/video/posters/interact-wedding-shallow.jpg',
    ru: {
      title: 'Shallow — первый свадебный танец с Luxury Cover Band',
      description: 'Посмотрите, как звучит Shallow в исполнении Luxury Cover Band для первого свадебного танца. Фрагмент записи длительностью около минуты.',
      context: 'Это свадебный фрагмент Shallow. На странице свадебной программы собраны другие записи и варианты выступления. Если вы уже выбрали песню для первого танца, обсудим её исполнение заранее.',
      relatedUrl: '/events/wedding/', relatedLabel: 'Музыка для свадьбы и первого танца',
    },
    en: {
      title: 'Shallow — first dance with Luxury Cover Band',
      description: 'Watch Luxury Cover Band perform Shallow for a wedding first dance. The clip runs for about one minute.',
      context: 'This wedding clip features Shallow. Our wedding page has more videos and programme options. If you already have a first-dance song in mind, we can discuss how to perform it.',
      relatedUrl: '/en/events/wedding/', relatedLabel: 'Wedding and first-dance music',
    },
  },
  {
    slug: 'danza-kuduro', mediaSlug: 'promo-danza-cuduro', published: '2026-08-28T21:21:58Z',
    poster: 'assets/video/posters/promo-danza-cuduro-2026.jpg',
    // This published performance is not in the downloadable promo package.
    asset: { family: 'promo-danza-cuduro', has720: true, duration: 16.533, width: 1280, height: 720 },
    ru: {
      title: 'Danza Kuduro — живое исполнение Luxury Cover Band',
      description: 'Фрагмент живого исполнения Danza Kuduro группой Luxury Cover Band. Послушайте запись и посмотрите другие номера танцевальной программы.',
      context: 'Danza Kuduro в живом исполнении, короткий фрагмент на 17 секунд. Другие концертные записи собраны на главной. Программу и состав для вашего танцпола согласуем отдельно.',
      relatedUrl: '/#videos', relatedLabel: 'Другие видео Luxury Cover Band',
    },
    en: {
      title: 'Danza Kuduro — live by Luxury Cover Band',
      description: 'A short clip of Luxury Cover Band performing Danza Kuduro live. Watch the performance and explore more live videos from the band.',
      context: 'This 17-second clip features a live performance of Danza Kuduro. Find more concert videos on our homepage. We agree the dance programme and lineup for your event separately.',
      relatedUrl: '/en/#videos', relatedLabel: 'More Luxury Cover Band videos',
    },
  },
  {
    slug: 'amore-no', mediaSlug: 'promo-amore-no', published: '2026-11-29T11:28:57Z',
    poster: 'assets/video/posters/promo-amore-no.jpg',
    ru: {
      title: 'Amore No — итальянская программа Luxury Cover Band',
      description: 'Amore No в исполнении Luxury Cover Band. Фрагмент из итальянской программы длительностью чуть больше минуты.',
      context: 'Этот фрагмент показывает, как звучит Amore No в нашей итальянской программе. Другие записи и варианты программы есть на странице итальянского репертуара.',
      relatedUrl: '/programs/italian/', relatedLabel: 'Итальянская программа и другие видео',
    },
    en: {
      title: 'Amore No — Italian programme by Luxury Cover Band',
      description: 'Watch Luxury Cover Band perform Amore No. This clip from the Italian programme runs just over a minute.',
      context: 'This clip features Amore No from our Italian programme. Find more recordings and programme options on the Italian music page.',
      relatedUrl: '/en/programs/italian/', relatedLabel: 'Italian programme and more videos',
    },
  },
  {
    slug: 'cosa-sei', mediaSlug: 'thematic-italian', published: '2026-11-29T19:08:08Z',
    poster: 'assets/video/posters/thematic-italian.jpg',
    ru: {
      title: 'Cosa sei — итальянская программа Luxury Cover Band',
      description: 'Cosa sei в исполнении Luxury Cover Band. Фрагмент итальянской программы, 41 секунда.',
      context: 'В ролике звучит Cosa sei. Другие записи и варианты итальянской программы собраны на отдельной странице.',
      relatedUrl: '/programs/italian/', relatedLabel: 'Вся итальянская программа',
    },
    en: {
      title: 'Cosa sei — Italian programme by Luxury Cover Band',
      description: 'Watch Luxury Cover Band perform Cosa sei in this 41-second clip from the Italian programme.',
      context: 'This clip features Cosa sei. Visit our Italian programme page for more recordings and performance options.',
      relatedUrl: '/en/programs/italian/', relatedLabel: 'Explore the Italian programme',
    },
  },
  {
    slug: 'loca-loca', mediaSlug: 'promo-loca-loca', published: '2026-11-29T16:46:39Z',
    poster: 'assets/video/posters/promo-loca-loca.jpg',
    ru: {
      title: 'Loca Loca — LAZ и Luxury Cover Band',
      description: 'Loca Loca в исполнении вокалиста LAZ и Luxury Cover Band. Короткий фрагмент танцевальной программы, около 30 секунд.',
      context: 'В этом промофрагменте звучит Loca Loca. На странице LAZ есть другие записи и информация о вокалисте.',
      relatedUrl: '/vocalists/laz/', relatedLabel: 'LAZ: другие выступления',
    },
    en: {
      title: 'Loca Loca — LAZ and Luxury Cover Band',
      description: 'A 30-second promo clip of Loca Loca featuring vocalist LAZ and Luxury Cover Band.',
      context: 'This short clip features Loca Loca. Find more recordings and information on the LAZ vocalist page.',
      relatedUrl: '/en/vocalists/laz/', relatedLabel: 'Watch more performances by LAZ',
    },
  },
  {
    slug: 'lets-get-it-started',
    mediaSlug: 'promo-lets-get-it-started',
    published: '2026-11-29T15:12:25Z',
    poster: 'assets/video/posters/promo-lets-get-it-started.jpg',
    ru: {
      title: 'Let’s Get It Started — LAZ и Luxury Cover Band',
      description: '30-секундный фрагмент Let’s Get It Started с вокалистом LAZ и Luxury Cover Band.',
      context: 'В этом ролике LAZ исполняет Let’s Get It Started. На странице вокалиста можно посмотреть другие записи с его участием.',
      relatedUrl: '/vocalists/laz/', relatedLabel: 'Другие записи с LAZ',
    },
    en: {
      title: 'Let’s Get It Started — LAZ and Luxury Cover Band',
      description: 'A short clip of Let’s Get It Started featuring vocalist LAZ and Luxury Cover Band.',
      context: 'Watch LAZ perform Let’s Get It Started, then visit his vocalist profile for more footage.',
      relatedUrl: '/en/vocalists/laz/', relatedLabel: 'More performances featuring LAZ',
    },
  },
  {
    slug: 'je-veux',
    mediaSlug: 'thematic-french',
    published: '2026-10-15T00:38:19Z',
    poster: 'assets/video/posters/thematic-french.jpg',
    ru: {
      title: 'Je veux — французская программа Luxury Cover Band',
      description: 'Фрагмент Je veux из французской программы Luxury Cover Band. Продолжительность записи — около 53 секунд.',
      context: 'Je veux входит во французскую программу группы. Другие фрагменты и примеры песен собраны на странице программ.',
      relatedUrl: '/programs/#program-french', relatedLabel: 'Французская программа',
    },
    en: {
      title: 'Je veux — Luxury Cover Band’s French programme',
      description: 'A 53-second clip of Je veux from Luxury Cover Band’s French programme.',
      context: 'Je veux is part of the band’s French programme. Visit the programme page for more recordings and examples from the repertoire.',
      relatedUrl: '/en/programs/#program-french', relatedLabel: 'The French programme',
    },
  },
  {
    slug: 'teddy-latina-promo',
    mediaSlug: 'teddy-latina-promo',
    published: '2026-08-28T21:21:59Z',
    ru: {
      title: 'Тедди — латиноамериканская программа Luxury Cover Band',
      description: 'Минутное промовидео вокалиста Тедди из латиноамериканской программы Luxury Cover Band.',
      context: 'В ролике показаны фрагменты программы с Тедди. На странице программ можно посмотреть другие видео этого направления.',
      relatedUrl: '/programs/#program-latin', relatedLabel: 'Латиноамериканская программа',
      poster: 'assets/video/posters/teddy-latina-promo-ru-4x3.jpg',
    },
    en: {
      title: 'Teddy — Latin programme by Luxury Cover Band',
      description: 'A one-minute promo featuring vocalist Teddy in Luxury Cover Band’s Latin programme.',
      context: 'The video shows excerpts from the programme featuring Teddy. The programme page has more Latin clips.',
      relatedUrl: '/en/programs/#program-latin', relatedLabel: 'Latin programme',
      poster: 'assets/video/posters/teddy-latina-promo-en-4x3.jpg',
    },
  },
  {
    slug: 'vintage-jazz',
    mediaSlug: 'live-jazz-vintage',
    published: '2026-08-28T21:21:57Z',
    poster: 'assets/video/posters/live-jazz-vintage.jpg',
    ru: {
      title: 'Винтажный джаз — Luxury Cover Band',
      description: 'Двухминутный фрагмент джазовой программы Luxury Cover Band в винтажном стиле.',
      context: 'Запись знакомит с джазовым звучанием группы. На главной странице собраны другие видео и примеры программ.',
      relatedUrl: '/#videos', relatedLabel: 'Другие видео Luxury Cover Band',
    },
    en: {
      title: 'Vintage Jazz — Luxury Cover Band',
      description: 'A two-minute clip of Luxury Cover Band’s vintage jazz programme.',
      context: 'Listen to the band’s jazz sound in this clip. The home page has more performance videos and programme examples.',
      relatedUrl: '/en/#videos', relatedLabel: 'More Luxury Cover Band videos',
    },
  },
  {
    slug: 'simply-the-best',
    mediaSlug: 'live-simple-the-best',
    asset: { family: 'live-simple-the-best', duration: 19.249002, has720: true, width: 406, height: 720 },
    published: '2026-08-28T21:21:57Z',
    poster: 'assets/video/posters/live-simple-the-best.jpg',
    ru: {
      title: 'Simply the Best — джазовая версия Luxury Cover Band',
      description: 'Короткий фрагмент живого исполнения Simply the Best в джазовой версии Luxury Cover Band.',
      context: 'Этот 19-секундный фрагмент показывает, как знакомая песня звучит в джазовом сете группы. На главной странице есть другие видео с выступлений.',
      relatedUrl: '/#videos', relatedLabel: 'Другие видео Luxury Cover Band',
    },
    en: {
      title: 'Simply the Best — Luxury Cover Band’s jazz version',
      description: 'A short live clip of Luxury Cover Band’s jazz version of Simply the Best.',
      context: 'Hear how the song sounds in the band’s jazz set in this 19-second clip. There are more live videos on the home page.',
      relatedUrl: '/en/#videos', relatedLabel: 'More Luxury Cover Band videos',
    },
  },
];

// The media manifest supplies duration, dimensions and stable content URLs.
// `published` is when the original file was uploaded to the production server
// (its Last-Modified). The owner chose that as the publication date on 2026-12-06;
// do not substitute event or build dates.
export default performances.flatMap(performance => {
  const asset = performance.asset ?? media[performance.mediaSlug];
  if (!asset?.family || !asset.duration || !asset.has720) throw new Error(`Missing watch video metadata: ${performance.mediaSlug}`);
  if (!performance.published) throw new Error(`Missing watch video publication date: ${performance.slug}`);
  const seconds = Math.round(asset.duration);
  return ['ru', 'en'].map(lang => ({
    ...performance[lang],
    lang,
    slug: performance.slug,
    mediaSlug: performance.mediaSlug,
    uploadDate: performance.published,
    url: `${lang === 'en' ? '/en' : ''}/watch/${performance.slug}/`,
    aboutUrl: `${lang === 'en' ? '/en' : ''}/about/#examples`,
    poster: performance[lang].poster ?? performance.poster ?? `assets/video/posters/watch-${performance.slug}.jpg`,
    contentPath: `assets/video/mp4/${asset.family}-720.mp4`,
    width: asset.width,
    height: asset.height,
    durationSeconds: seconds,
    durationISO: `PT${seconds}S`,
    durationLabel: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  }));
});
