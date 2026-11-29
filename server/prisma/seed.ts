import {
  PrismaClient,
  Role,
  OrderMode,
  OrderStatus,
  TimeSlot,
  LedgerType,
  LedgerReferenceType,
  PayoutStatus,
  NotificationType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Fixed IDs keep the seeder idempotent across repeated runs.
const SEED_IDS = {
  evacuationLog1: '11111111-1111-4111-8111-111111111101',
  payoutPending1: '22222222-2222-4222-8222-222222222201',
  ledgerOrder1: '33333333-3333-4333-8333-333333333301',
  ledgerOrder2: '33333333-3333-4333-8333-333333333302',
  ledgerPayoutHold: '33333333-3333-4333-8333-333333333303',
  notif1: '44444444-4444-4444-8444-444444444401',
  notif2: '44444444-4444-4444-8444-444444444402',
};

async function main() {
  const demoPasswordHash = await bcrypt.hash('EcoDrop123!', 10);

  // 1. Waste categories
  const categoryData = [
    {
      name: 'Plastik PET',
      slug: 'plastik-pet',
      description: 'Botol minuman plastik bening/biru muda dalam kondisi bersih dan diremukkan.',
      pointsPerKg: 120,
      co2FactorPerKg: 1.85,
    },
    {
      name: 'Kardus & Kertas',
      slug: 'kardus-kertas',
      description: 'Kardus paket, kertas HVS, koran, dan majalah kering tanpa lapisan plastik.',
      pointsPerKg: 80,
      co2FactorPerKg: 1.12,
    },
    {
      name: 'Minyak Jelantah',
      slug: 'minyak-jelantah',
      description: 'Minyak goreng bekas rumah tangga yang disaring dan dikemas dalam botol tertutup.',
      pointsPerKg: 200,
      co2FactorPerKg: 2.65,
    },
    {
      name: 'Logam & Kaleng',
      slug: 'logam-kaleng',
      description: 'Kaleng minuman aluminium, kaleng makanan bersih, dan logam ringan non-berbahaya.',
      pointsPerKg: 180,
      co2FactorPerKg: 3.4,
    },
    {
      name: 'E-Waste Kecil',
      slug: 'e-waste-kecil',
      description: 'Kabel rusak, charger, ponsel bekas, baterai kecil, dan perangkat elektronik genggam.',
      pointsPerKg: 350,
      co2FactorPerKg: 4.8,
    },
    {
      name: 'Kaca & Botol',
      slug: 'kaca-botol',
      description: 'Botol kaca bening atau berwarna dalam kondisi utuh, bersih, dan tanpa tutup logam.',
      pointsPerKg: 100,
      co2FactorPerKg: 0.95,
    },
  ];

  const categories: Record<string, { id: string; pointsPerKg: number; co2FactorPerKg: number }> = {};
  for (const cat of categoryData) {
    const record = await prisma.wasteCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        pointsPerKg: cat.pointsPerKg,
        co2FactorPerKg: cat.co2FactorPerKg,
        isActive: true,
      },
      create: cat,
    });
    categories[cat.slug] = {
      id: record.id,
      pointsPerKg: cat.pointsPerKg,
      co2FactorPerKg: cat.co2FactorPerKg,
    };
  }

  // 2. Drop-points in Bandung (8 locations spanning <70%, 70-95%, >95%, and >80% critical)
  const dropPointData = [
    {
      name: 'Hub Dago Ir. H. Juanda',
      address: 'Jl. Ir. H. Juanda No. 112, Dago, Coblong, Bandung',
      lat: -6.8915,
      lng: 107.6131,
      operatingHours: '08:00 - 18:00',
      maxCapacityKg: 500,
      currentLoadKg: 180,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'minyak-jelantah', 'logam-kaleng', 'e-waste-kecil'],
    },
    {
      name: 'Drop Point Cibeunying & Taman Lansia',
      address: 'Jl. Cisangkuy No. 18, Citarum, Bandung Wetan, Bandung',
      lat: -6.9021,
      lng: 107.6215,
      operatingHours: '07:30 - 17:30',
      maxCapacityKg: 500,
      currentLoadKg: 410,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'logam-kaleng'],
    },
    {
      name: 'Sentra Daur Ulang Pasteur',
      address: 'Jl. Dr. Djunjunan No. 88, Pasteur, Sukajadi, Bandung',
      lat: -6.8938,
      lng: 107.5865,
      operatingHours: '08:00 - 17:00',
      maxCapacityKg: 400,
      currentLoadKg: 120,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'minyak-jelantah', 'logam-kaleng'],
    },
    {
      name: 'Posko Setor Braga',
      address: 'Jl. Braga No. 45, Sumur Bandung, Bandung',
      lat: -6.9178,
      lng: 107.6095,
      operatingHours: '08:00 - 16:30',
      maxCapacityKg: 300,
      currentLoadKg: 294,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'e-waste-kecil'],
    },
    {
      name: 'Drop Point Riau Martadinata',
      address: 'Jl. L.L.R.E. Martadinata No. 64, Bandung Wetan, Bandung',
      lat: -6.9082,
      lng: 107.6192,
      operatingHours: '08:30 - 19:00',
      maxCapacityKg: 400,
      currentLoadKg: 210,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'minyak-jelantah', 'e-waste-kecil'],
    },
    {
      name: 'Hub Buah Batu',
      address: 'Jl. Buah Batu No. 175, Turangga, Lengkong, Bandung',
      lat: -6.9395,
      lng: 107.6258,
      operatingHours: '08:00 - 17:30',
      maxCapacityKg: 400,
      currentLoadKg: 340,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'logam-kaleng', 'minyak-jelantah'],
    },
    {
      name: 'Drop Point Cihampelas',
      address: 'Jl. Cihampelas No. 92, Cipaganti, Coblong, Bandung',
      lat: -6.8959,
      lng: 107.6042,
      operatingHours: '09:00 - 18:00',
      maxCapacityKg: 350,
      currentLoadKg: 90,
      categorySlugs: ['plastik-pet', 'kardus-kertas', 'logam-kaleng', 'e-waste-kecil'],
    },
    {
      name: 'Sentra Antapani',
      address: 'Jl. Terusan Jakarta No. 140, Antapani Tengah, Bandung',
      lat: -6.9154,
      lng: 107.6578,
      operatingHours: '08:00 - 17:00',
      maxCapacityKg: 400,
      currentLoadKg: 388,
      categorySlugs: ['plastik-pet', 'minyak-jelantah', 'logam-kaleng'],
    },
  ];

  const dropPoints: Record<string, string> = {};
  for (const dp of dropPointData) {
    const record = await prisma.dropPoint.upsert({
      where: { name: dp.name },
      update: {
        address: dp.address,
        lat: dp.lat,
        lng: dp.lng,
        operatingHours: dp.operatingHours,
        maxCapacityKg: dp.maxCapacityKg,
        currentLoadKg: dp.currentLoadKg,
        isActive: true,
      },
      create: {
        name: dp.name,
        address: dp.address,
        lat: dp.lat,
        lng: dp.lng,
        operatingHours: dp.operatingHours,
        maxCapacityKg: dp.maxCapacityKg,
        currentLoadKg: dp.currentLoadKg,
        isActive: true,
      },
    });
    dropPoints[dp.name] = record.id;

    for (const slug of dp.categorySlugs) {
      await prisma.dropPointCategory.upsert({
        where: {
          dropPointId_wasteCategoryId: {
            dropPointId: record.id,
            wasteCategoryId: categories[slug].id,
          },
        },
        update: {},
        create: {
          dropPointId: record.id,
          wasteCategoryId: categories[slug].id,
        },
      });
    }
  }

  // 3. Demo users (3 primary Quick Demo Login accounts + 2 extra collectors + 1 extra user)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@ecodrop.id' },
    update: { fullName: 'Nadia Kusuma', phone: '081190001001', role: Role.ADMIN },
    create: {
      email: 'admin@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Nadia Kusuma',
      phone: '081190001001',
      role: Role.ADMIN,
    },
  });

  const collector1 = await prisma.user.upsert({
    where: { email: 'kurir@ecodrop.id' },
    update: {
      fullName: 'Dimas Santoso',
      phone: '081280002001',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
    },
    create: {
      email: 'kurir@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Dimas Santoso',
      phone: '081280002001',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
    },
  });

  const collector2 = await prisma.user.upsert({
    where: { email: 'kurir2@ecodrop.id' },
    update: {
      fullName: 'Fajar Hidayat',
      phone: '081280002002',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Sentra Daur Ulang Pasteur'],
    },
    create: {
      email: 'kurir2@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Fajar Hidayat',
      phone: '081280002002',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Sentra Daur Ulang Pasteur'],
    },
  });

  await prisma.user.upsert({
    where: { email: 'kurir3@ecodrop.id' },
    update: {
      fullName: 'Bagas Prasetyo',
      phone: '081280002003',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Hub Buah Batu'],
    },
    create: {
      email: 'kurir3@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Bagas Prasetyo',
      phone: '081280002003',
      role: Role.COLLECTOR,
      baseDropPointId: dropPoints['Hub Buah Batu'],
    },
  });

  const wargaUser = await prisma.user.upsert({
    where: { email: 'warga@ecodrop.id' },
    update: {
      fullName: 'Raka Pratama',
      phone: '081370003001',
      role: Role.USER,
      defaultAddress: 'Jl. Dipatiukur No. 35, Lebakgede, Coblong, Bandung',
      defaultLat: -6.8932,
      defaultLng: 107.6152,
    },
    create: {
      email: 'warga@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Raka Pratama',
      phone: '081370003001',
      role: Role.USER,
      defaultAddress: 'Jl. Dipatiukur No. 35, Lebakgede, Coblong, Bandung',
      defaultLat: -6.8932,
      defaultLng: 107.6152,
    },
  });

  const wargaUser2 = await prisma.user.upsert({
    where: { email: 'sinta@ecodrop.id' },
    update: {
      fullName: 'Sinta Maharani',
      phone: '081370003002',
      role: Role.USER,
      defaultAddress: 'Jl. Ciumbuleuit No. 48, Cidadap, Bandung',
      defaultLat: -6.8768,
      defaultLng: 107.6049,
    },
    create: {
      email: 'sinta@ecodrop.id',
      passwordHash: demoPasswordHash,
      fullName: 'Sinta Maharani',
      phone: '081370003002',
      role: Role.USER,
      defaultAddress: 'Jl. Ciumbuleuit No. 48, Cidadap, Bandung',
      defaultLat: -6.8768,
      defaultLng: 107.6049,
    },
  });

  // 4. Rewards catalog
  const rewardData = [
    {
      name: 'Voucher Belanja Minimarket Rp 25.000',
      description: 'Kode voucher belanja kebutuhan harian senilai Rp 25.000 untuk minimarket mitra.',
      category: 'VOUCHER',
      pointsCost: 2500,
      stock: 25,
    },
    {
      name: 'Donasi 1 Bibit Mangrove Pesisir Utara',
      description: 'Penanaman 1 bibit mangrove atas nama Anda bekerja sama dengan komunitas pesisir.',
      category: 'DONATION',
      pointsCost: 1000,
      stock: 100,
    },
    {
      name: 'Voucher Kopi Lokal Rp 15.000',
      description: 'Potongan langsung Rp 15.000 di kedai kopi mitra ramah lingkungan.',
      category: 'VOUCHER',
      pointsCost: 1500,
      stock: 40,
    },
    {
      name: 'Tumbler Stainless EcoDrop 500ml',
      description: 'Botol minum insulasi ganda untuk mengurangi penggunaan plastik sekali pakai.',
      category: 'MERCHANDISE',
      pointsCost: 4500,
      stock: 12,
    },
    {
      name: 'Saldo E-Toll Simulasi Rp 20.000',
      description: 'Klaim kode isi ulang kartu transportasi publik senilai Rp 20.000.',
      category: 'VOUCHER',
      pointsCost: 2000,
      stock: 30,
    },
  ];

  for (const r of rewardData) {
    await prisma.reward.upsert({
      where: { name: r.name },
      update: { description: r.description, category: r.category, pointsCost: r.pointsCost, isActive: true },
      create: r,
    });
  }

  // 5. Realistic orders across FSM statuses (idempotent by unique bookingCode)
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

  const completedOrder1 = await prisma.order.upsert({
    where: { bookingCode: 'ECO-1001' },
    update: {},
    create: {
      bookingCode: 'ECO-1001',
      mode: OrderMode.PICKUP,
      status: OrderStatus.COMPLETED,
      userId: wargaUser.id,
      collectorId: collector1.id,
      dropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
      scheduledDate: lastWeek,
      timeSlot: TimeSlot.MORNING,
      pickupAddress: 'Jl. Dipatiukur No. 35, Lebakgede, Coblong, Bandung',
      pickupLat: -6.8932,
      pickupLng: 107.6152,
      userNotes: 'Karung diletakkan di teras depan pagar.',
      totalEstimatedWeightKg: 8.5,
      totalActualWeightKg: 9.0,
      totalPointsEarned: 1120,
      totalCo2SavedKg: 15.81,
      completedAt: lastWeek,
      items: {
        create: [
          {
            wasteCategoryId: categories['plastik-pet'].id,
            estimatedWeightKg: 5.0,
            actualWeightKg: 5.5,
            pointsPerKgSnapshot: 120,
            co2FactorSnapshot: 1.85,
            pointsAwarded: 660,
            co2SavedKg: 10.175,
          },
          {
            wasteCategoryId: categories['kardus-kertas'].id,
            estimatedWeightKg: 3.5,
            actualWeightKg: 3.5,
            pointsPerKgSnapshot: 80,
            co2FactorSnapshot: 1.12,
            pointsAwarded: 280,
            co2SavedKg: 3.92,
          },
          {
            wasteCategoryId: categories['logam-kaleng'].id,
            estimatedWeightKg: 1.0,
            actualWeightKg: 1.0,
            pointsPerKgSnapshot: 180,
            co2FactorSnapshot: 3.4,
            pointsAwarded: 180,
            co2SavedKg: 3.4,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser.id, note: 'Pesanan penjemputan dibuat' },
          { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.ASSIGNED, changedById: adminUser.id, note: 'Ditugaskan ke Dimas Santoso' },
          { fromStatus: OrderStatus.ASSIGNED, toStatus: OrderStatus.ON_THE_WAY, changedById: collector1.id, note: 'Kurir menuju lokasi penjemputan' },
          { fromStatus: OrderStatus.ON_THE_WAY, toStatus: OrderStatus.COMPLETED, changedById: collector1.id, note: 'Timbangan diverifikasi sesuai' },
        ],
      },
    },
  });

  const completedOrder2 = await prisma.order.upsert({
    where: { bookingCode: 'ECO-1002' },
    update: {},
    create: {
      bookingCode: 'ECO-1002',
      mode: OrderMode.SELF_DROPOFF,
      status: OrderStatus.COMPLETED,
      userId: wargaUser.id,
      collectorId: collector1.id,
      dropPointId: dropPoints['Drop Point Riau Martadinata'],
      scheduledDate: yesterday,
      timeSlot: TimeSlot.AFTERNOON,
      totalEstimatedWeightKg: 4.0,
      totalActualWeightKg: 4.5,
      totalPointsEarned: 1125,
      totalCo2SavedKg: 14.075,
      completedAt: yesterday,
      items: {
        create: [
          {
            wasteCategoryId: categories['minyak-jelantah'].id,
            estimatedWeightKg: 3.0,
            actualWeightKg: 3.0,
            pointsPerKgSnapshot: 200,
            co2FactorSnapshot: 2.65,
            pointsAwarded: 600,
            co2SavedKg: 7.95,
          },
          {
            wasteCategoryId: categories['e-waste-kecil'].id,
            estimatedWeightKg: 1.0,
            actualWeightKg: 1.5,
            pointsPerKgSnapshot: 350,
            co2FactorSnapshot: 4.8,
            pointsAwarded: 525,
            co2SavedKg: 7.2,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser.id, note: 'Booking setor mandiri dibuat' },
          { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.COMPLETED, changedById: collector1.id, note: 'Kode ECO-1002 diverifikasi di lokasi' },
        ],
      },
    },
  });

  // Pending PICKUP for Smart Dispatch Board demo
  await prisma.order.upsert({
    where: { bookingCode: 'ECO-2001' },
    update: {},
    create: {
      bookingCode: 'ECO-2001',
      mode: OrderMode.PICKUP,
      status: OrderStatus.PENDING,
      userId: wargaUser2.id,
      scheduledDate: today,
      timeSlot: TimeSlot.AFTERNOON,
      pickupAddress: 'Jl. Ciumbuleuit No. 48, Cidadap, Bandung',
      pickupLat: -6.8768,
      pickupLng: 107.6049,
      userNotes: 'Mohon hubungi satpam kompleks saat tiba.',
      totalEstimatedWeightKg: 6.5,
      items: {
        create: [
          {
            wasteCategoryId: categories['plastik-pet'].id,
            estimatedWeightKg: 4.0,
            pointsPerKgSnapshot: 120,
            co2FactorSnapshot: 1.85,
          },
          {
            wasteCategoryId: categories['kardus-kertas'].id,
            estimatedWeightKg: 2.5,
            pointsPerKgSnapshot: 80,
            co2FactorSnapshot: 1.12,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser2.id, note: 'Menunggu penugasan kurir' },
        ],
      },
    },
  });

  // Assigned PICKUP for Collector Manifest demo
  await prisma.order.upsert({
    where: { bookingCode: 'ECO-2002' },
    update: {},
    create: {
      bookingCode: 'ECO-2002',
      mode: OrderMode.PICKUP,
      status: OrderStatus.ASSIGNED,
      userId: wargaUser.id,
      collectorId: collector1.id,
      dropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
      scheduledDate: today,
      timeSlot: TimeSlot.MORNING,
      pickupAddress: 'Jl. Dipatiukur No. 35, Lebakgede, Coblong, Bandung',
      pickupLat: -6.8932,
      pickupLng: 107.6152,
      totalEstimatedWeightKg: 5.0,
      items: {
        create: [
          {
            wasteCategoryId: categories['minyak-jelantah'].id,
            estimatedWeightKg: 5.0,
            pointsPerKgSnapshot: 200,
            co2FactorSnapshot: 2.65,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser.id, note: 'Pesanan dibuat' },
          { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.ASSIGNED, changedById: adminUser.id, note: 'Ditugaskan ke Dimas Santoso' },
        ],
      },
    },
  });

  // Pending SELF_DROPOFF ready for collector code verification demo
  await prisma.order.upsert({
    where: { bookingCode: 'ECO-8492' },
    update: {},
    create: {
      bookingCode: 'ECO-8492',
      mode: OrderMode.SELF_DROPOFF,
      status: OrderStatus.PENDING,
      userId: wargaUser.id,
      dropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
      scheduledDate: today,
      timeSlot: TimeSlot.EVENING,
      totalEstimatedWeightKg: 3.5,
      items: {
        create: [
          {
            wasteCategoryId: categories['plastik-pet'].id,
            estimatedWeightKg: 3.5,
            pointsPerKgSnapshot: 120,
            co2FactorSnapshot: 1.85,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser.id, note: 'Siap disetor mandiri ke Hub Dago Ir. H. Juanda' },
        ],
      },
    },
  });

  // Extra active task for collector2 so workload scoring differs across collectors
  await prisma.order.upsert({
    where: { bookingCode: 'ECO-2003' },
    update: {},
    create: {
      bookingCode: 'ECO-2003',
      mode: OrderMode.PICKUP,
      status: OrderStatus.ON_THE_WAY,
      userId: wargaUser2.id,
      collectorId: collector2.id,
      dropPointId: dropPoints['Sentra Daur Ulang Pasteur'],
      scheduledDate: today,
      timeSlot: TimeSlot.MORNING,
      pickupAddress: 'Jl. Setiabudi No. 102, Sukasari, Bandung',
      pickupLat: -6.8678,
      pickupLng: 107.5934,
      totalEstimatedWeightKg: 7.0,
      items: {
        create: [
          {
            wasteCategoryId: categories['kardus-kertas'].id,
            estimatedWeightKg: 7.0,
            pointsPerKgSnapshot: 80,
            co2FactorSnapshot: 1.12,
          },
        ],
      },
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: wargaUser2.id, note: 'Pesanan dibuat' },
          { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.ASSIGNED, changedById: adminUser.id, note: 'Ditugaskan ke Fajar Hidayat' },
          { fromStatus: OrderStatus.ASSIGNED, toStatus: OrderStatus.ON_THE_WAY, changedById: collector2.id, note: 'Kurir sedang dalam perjalanan' },
        ],
      },
    },
  });

  // 6. Pending payout + matching append-only PointLedger history (1120 + 1125 - 500 = 1745 PTS)
  await prisma.payoutRequest.upsert({
    where: { id: SEED_IDS.payoutPending1 },
    update: {},
    create: {
      id: SEED_IDS.payoutPending1,
      userId: wargaUser.id,
      pointsAmount: 500,
      rupiahEquivalent: 5000,
      destinationType: 'EWALLET',
      providerName: 'GoPay',
      accountNumber: '081370003001',
      accountHolderName: 'Raka Pratama',
      status: PayoutStatus.PENDING,
    },
  });

  await prisma.pointLedger.upsert({
    where: { id: SEED_IDS.ledgerOrder1 },
    update: {},
    create: {
      id: SEED_IDS.ledgerOrder1,
      userId: wargaUser.id,
      type: LedgerType.CREDIT,
      amount: 1120,
      balanceAfter: 1120,
      referenceType: LedgerReferenceType.ORDER,
      referenceId: completedOrder1.id,
      description: 'Poin dari penyelesaian order ECO-1001',
      createdAt: lastWeek,
    },
  });

  await prisma.pointLedger.upsert({
    where: { id: SEED_IDS.ledgerOrder2 },
    update: {},
    create: {
      id: SEED_IDS.ledgerOrder2,
      userId: wargaUser.id,
      type: LedgerType.CREDIT,
      amount: 1125,
      balanceAfter: 2245,
      referenceType: LedgerReferenceType.ORDER,
      referenceId: completedOrder2.id,
      description: 'Poin dari penyelesaian order ECO-1002',
      createdAt: yesterday,
    },
  });

  await prisma.pointLedger.upsert({
    where: { id: SEED_IDS.ledgerPayoutHold },
    update: {},
    create: {
      id: SEED_IDS.ledgerPayoutHold,
      userId: wargaUser.id,
      type: LedgerType.HOLD,
      amount: -500,
      balanceAfter: 1745,
      referenceType: LedgerReferenceType.PAYOUT_REQUEST,
      referenceId: SEED_IDS.payoutPending1,
      description: 'Saldo ditahan untuk penarikan simulasi ke GoPay',
      createdAt: today,
    },
  });

  // 7. Multi-month historical COMPLETED orders for Admin Recharts analytics (idempotent by bookingCode)
  const monthAgo = (m: number) => new Date(today.getFullYear(), today.getMonth() - m, 14, 10, 0, 0);
  const historicalSpecs = [
    {
      code: 'ECO-0901',
      monthsBack: 4,
      mode: OrderMode.PICKUP,
      userId: wargaUser2.id,
      collectorId: collector1.id,
      dpName: 'Hub Dago Ir. H. Juanda',
      items: [
        { slug: 'plastik-pet', kg: 14.5 },
        { slug: 'kardus-kertas', kg: 18.0 },
      ],
    },
    {
      code: 'ECO-0902',
      monthsBack: 3,
      mode: OrderMode.SELF_DROPOFF,
      userId: wargaUser2.id,
      collectorId: collector2.id,
      dpName: 'Sentra Daur Ulang Pasteur',
      items: [
        { slug: 'minyak-jelantah', kg: 9.0 },
        { slug: 'logam-kaleng', kg: 11.5 },
      ],
    },
    {
      code: 'ECO-0903',
      monthsBack: 2,
      mode: OrderMode.PICKUP,
      userId: wargaUser2.id,
      collectorId: collector1.id,
      dpName: 'Drop Point Cibeunying & Taman Lansia',
      items: [
        { slug: 'plastik-pet', kg: 22.0 },
        { slug: 'e-waste-kecil', kg: 6.5 },
        { slug: 'kardus-kertas', kg: 15.0 },
      ],
    },
    {
      code: 'ECO-0904',
      monthsBack: 1,
      mode: OrderMode.SELF_DROPOFF,
      userId: wargaUser2.id,
      collectorId: collector2.id,
      dpName: 'Drop Point Riau Martadinata',
      items: [
        { slug: 'kardus-kertas', kg: 26.0 },
        { slug: 'minyak-jelantah', kg: 12.0 },
        { slug: 'logam-kaleng', kg: 8.5 },
      ],
    },
  ];

  for (const spec of historicalSpecs) {
    const dt = monthAgo(spec.monthsBack);
    const totalKg = Math.round(spec.items.reduce((s, i) => s + i.kg, 0) * 100) / 100;
    const totalPts = spec.items.reduce((s, i) => s + Math.round(i.kg * categories[i.slug].pointsPerKg), 0);
    const totalCo2 =
      Math.round(spec.items.reduce((s, i) => s + i.kg * categories[i.slug].co2FactorPerKg, 0) * 1000) / 1000;

    await prisma.order.upsert({
      where: { bookingCode: spec.code },
      update: {},
      create: {
        bookingCode: spec.code,
        mode: spec.mode,
        status: OrderStatus.COMPLETED,
        userId: spec.userId,
        collectorId: spec.collectorId,
        dropPointId: dropPoints[spec.dpName],
        scheduledDate: dt,
        timeSlot: TimeSlot.MORNING,
        pickupAddress: spec.mode === OrderMode.PICKUP ? 'Jl. Ciumbuleuit No. 48, Cidadap, Bandung' : null,
        pickupLat: spec.mode === OrderMode.PICKUP ? -6.8768 : null,
        pickupLng: spec.mode === OrderMode.PICKUP ? 107.6049 : null,
        totalEstimatedWeightKg: totalKg,
        totalActualWeightKg: totalKg,
        totalPointsEarned: totalPts,
        totalCo2SavedKg: totalCo2,
        completedAt: dt,
        createdAt: dt,
        items: {
          create: spec.items.map((i) => ({
            wasteCategoryId: categories[i.slug].id,
            estimatedWeightKg: i.kg,
            actualWeightKg: i.kg,
            pointsPerKgSnapshot: categories[i.slug].pointsPerKg,
            co2FactorSnapshot: categories[i.slug].co2FactorPerKg,
            pointsAwarded: Math.round(i.kg * categories[i.slug].pointsPerKg),
            co2SavedKg: Math.round(i.kg * categories[i.slug].co2FactorPerKg * 1000) / 1000,
          })),
        },
        statusHistory: {
          create: [
            { fromStatus: null, toStatus: OrderStatus.PENDING, changedById: spec.userId, note: 'Order historis', createdAt: dt },
            { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.COMPLETED, changedById: spec.collectorId, note: 'Selesai ditimbang', createdAt: dt },
          ],
        },
      },
    });
  }

  // Pending RewardRedemption for Admin Fulfillment queue demo
  const mangroveReward = await prisma.reward.findUnique({
    where: { name: 'Donasi 1 Bibit Mangrove Pesisir Utara' },
  });
  if (mangroveReward) {
    await prisma.rewardRedemption.upsert({
      where: { claimCode: 'RWD-DEMO01' },
      update: {},
      create: {
        userId: wargaUser2.id,
        rewardId: mangroveReward.id,
        pointsSpent: mangroveReward.pointsCost,
        claimCode: 'RWD-DEMO01',
      },
    });
  }

  // 8. Historical EvacuationLog & sample Notifications
  await prisma.evacuationLog.upsert({
    where: { id: SEED_IDS.evacuationLog1 },
    update: {},
    create: {
      id: SEED_IDS.evacuationLog1,
      dropPointId: dropPoints['Hub Dago Ir. H. Juanda'],
      adminId: adminUser.id,
      evacuatedWeightKg: 420.5,
      notes: 'Pengangkutan rutin oleh truk mitra zona selatan.',
      evacuatedAt: lastWeek,
    },
  });

  await prisma.notification.upsert({
    where: { id: SEED_IDS.notif1 },
    update: {},
    create: {
      id: SEED_IDS.notif1,
      userId: wargaUser.id,
      type: NotificationType.ORDER_COMPLETED,
      title: 'Order ECO-1002 Selesai Ditimbang',
      message: '1.125 PTS telah masuk ke Eco-Wallet Anda dari setor mandiri di Drop Point Riau Martadinata.',
      referenceId: completedOrder2.id,
      isRead: true,
    },
  });

  await prisma.notification.upsert({
    where: { id: SEED_IDS.notif2 },
    update: {},
    create: {
      id: SEED_IDS.notif2,
      userId: wargaUser.id,
      type: NotificationType.ORDER_ASSIGNED,
      title: 'Kurir Ditugaskan untuk ECO-2002',
      message: 'Dimas Santoso akan menjemput pesanan Anda pada slot pagi.',
      isRead: false,
    },
  });

  console.log('Seed completed cleanly: 5 categories, 8 drop-points, 6 users (3 demo), 5 rewards, 6 orders, 3 ledger entries.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
