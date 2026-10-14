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

  const friAfternoon = nextWeekday(5, 16);
  const satMorning = nextWeekday(6, 11);
  const satNoon = hours(satMorning, 1.5);

  const outing = await prisma.outing.create({
    data: {
      id: 'demo',
      title: 'Bookstore + ramen + park',
      description: 'A lazy afternoon out. Vote for when and where at each stop.',
      hostToken: 'demo-host',
      stops: {
        create: [
          {
            name: 'Bookstore',
            order: 0,
            slots: {
              create: [
                { startsAt: friAfternoon, endsAt: hours(friAfternoon, 1) },
                { startsAt: satMorning, endsAt: hours(satMorning, 1) },
              ],
            },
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
            slots: {
              create: [
                { startsAt: hours(friAfternoon, 1.5), endsAt: hours(friAfternoon, 3.5) },
                { startsAt: satNoon, endsAt: hours(satNoon, 2) },
              ],
            },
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
            slots: {
              create: [{ startsAt: hours(satNoon, 2.5), endsAt: hours(satNoon, 4.5) }],
            },
            venues: {
              create: [{ name: 'Mitchell Park', address: 'Palo Alto, CA', rating: 4.6, priceLevel: 0 }],
            },
          },
        ],
      },
    },
    include: {
      stops: {
        orderBy: { order: 'asc' },
        include: { slots: { orderBy: { startsAt: 'asc' } }, venues: { orderBy: { createdAt: 'asc' } } },
      },
    },
  });

  const [bookstore, ramen, park] = outing.stops;
  const [bsFri, bsSat] = bookstore.slots;
  const [ramenFri, ramenSat] = ramen.slots;
  const [parkSat] = park.slots;
  const [kepler, booksInc] = bookstore.venues;
  const [ramenNagi, orenchi] = ramen.venues;
  const [mitchellPark] = park.venues;

  // Guests' picks span multiple stops at once, same as one real save would.
  const guests = [
    {
      name: 'Alex',
      slots: [bsFri.id, ramenFri.id],
      venues: [kepler.id, ramenNagi.id],
    },
    {
      name: 'Sam',
      slots: [bsSat.id, ramenSat.id, parkSat.id],
      venues: [booksInc.id, ramenNagi.id, mitchellPark.id],
    },
    {
      name: 'Priya',
      slots: [bsSat.id, ramenSat.id],
      venues: [kepler.id, orenchi.id],
    },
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
