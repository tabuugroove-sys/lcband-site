const clips = [
	['live-baskov-revva', 'Басков + Ревва + Укупник', 'Baskov + Revva + Ukupnik'],
	['teddy-macarena', 'Тедди · Макарена', 'Teddy · Macarena'],
	['luxury-latin-dance-master-class', 'Тедди · Танцевальный мастер-класс', 'Teddy · Dance masterclass'],
	['interact-laz-coco-jambo', 'LAZ · Coco Jambo', 'LAZ · Coco Jambo'],
	['live-baskov-lcb', 'Басков и Luxury Cover Band', 'Baskov & Luxury Cover Band'],
	['live-soho', 'Soho Rooms', 'Soho Rooms']
];

function forLanguage(titleIndex, label) {
	return clips.map(clip => ({
		slug: clip[0],
		title: clip[titleIndex],
		label,
		poster: 'assets/video/posters/' + clip[0] + '.jpg'
	}));
}

export default {
	ru: forLanguage(1, 'Интерактив'),
	en: forLanguage(2, 'Audience participation')
};
