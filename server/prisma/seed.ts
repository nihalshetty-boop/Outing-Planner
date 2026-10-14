import { PrismaClient } from '@prisma/client';

/** Creates a fixed demo outing (id "demo"): a bookstore -> ramen -> park trip with a few guests. */
const prisma = new PrismaClient();

function nextWeekday(weekday: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7 || 7));
  d.setHours(hour, minute, 0, 0);
  return d;
}

const hours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);

async function main() {
  await prisma.outing.deleteMany({ where: { id: 'demo' } });

  const friEvening = nextWeekday(5, 16);
  const satMidday = nextWeekday(6, 11);
  const sunAfternoon = nextWeekday(0, 13);

  const outing = await prisma.outing.create({
    data: {
      id: 'demo',
      title: 'Bookstore + ramen + park',
      description: 'A lazy afternoon out. Vote for when you can make it, and where to go at each stop.',
      hostToken: 'demo-host',
      slots: {
        create: [
          { startsAt: friEvening, endsAt: hours(friEvening, 4) },
          { startsAt: satMidday, endsAt: hours(satMidday, 5) },
          { startsAt: sunAfternoon, endsAt: hours(sunAfternoon, 4) },
        ],
      },
      stops: {
        create: [
          {
            name: 'Bookstore',
            order: 0,
            venues: {
              create: [
                { name: "Kepler's Books", address: 'Menlo Park, CA', rating: 4.7, priceLevel: 2 },
                { name: 'Books Inc.', address: 'Palo Alto, CA', rating: 4.5, priceLevel: 2 },
              ],
            },
          },
          {
            name: 'Ramen',
            order: 1,
            venues: {
              create: [
                { name: 'Ramen Nagi', address: 'Palo Alto, CA', rating: 4.5, priceLevel: 2 },
                { name: 'Orenchi Ramen', address: 'Santa Clara, CA', rating: 4.4, priceLevel: 2 },
              ],
            },
          },
          {
            name: 'Park hangout',
            order: 2,
            venues: {
              create: [{ name: 'Mitchell Park', address: 'Palo Alto, CA', rating: 4.6, priceLevel: 0 }],
            },
          },
        ],
      },
    },
    include: {
      slots: { orderBy: { startsAt: 'asc' } },
      stops: { orderBy: { order: 'asc' }, include: { venues: { orderBy: { createdAt: 'asc' } } } },
    },
  });

  const [fri, sat, sun] = outing.slots;
  const [bookstore, ramen, park] = outing.stops;
  const [kepler, booksInc] = bookstore.venues;
  const [ramenNagi, orenchi] = ramen.venues;
  const [mitchellPark] = park.venues;

  const guests = [
    { name: 'Alex', slots: [fri.id, sat.id], venues: [kepler.id, ramenNagi.id] },
    { name: 'Sam', slots: [sat.id, sun.id], venues: [booksInc.id, ramenNagi.id, mitchellPark.id] },
    { name: 'Priya', slots: [sat.id], venues: [kepler.id, orenchi.id] },
  ];
  for (const g of guests) {
    await prisma.participant.create({
      data: {
        outingId: outing.id,
        name: g.name,
        availability: { create: g.slots.map((slotId) => ({ slotId })) },
        votes: { create: g.venues.map((venueId) => ({ venueId })) },
      },
    });
  }

  console.log('Seeded demo outing (Bookstore -> Ramen -> Park hangout):');
  console.log('  Guest link: http://localhost:5173/o/demo');
  console.log('  Host link:  http://localhost:5173/o/demo?host=demo-host');
}

main().finally(() => prisma.$disconnect());
