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
];

performances.push({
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
});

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
    poster: performance.poster ?? `assets/video/posters/watch-${performance.slug}.jpg`,
    contentPath: `assets/video/mp4/${asset.family}-720.mp4`,
    width: asset.width,
    height: asset.height,
    durationSeconds: seconds,
    durationISO: `PT${seconds}S`,
    durationLabel: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  }));
});
