import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

async function main() {
  console.log('Seeding Dadi-Dada Drop demo database...');
  console.log('NOTE: All seeded accounts, trips, and payment records are DEMO DATA ONLY.');

  const demoPassword = 'DemoPassword@123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Pricing Rules (Admin-managed)
  const pricingRules = [
    { assistanceType: 'WALKING_SUPPORT', basePricePaise: 14900, returnAddonPaise: 11900, perKmPaise: 2500, platformFeePercent: 15 },
    { assistanceType: 'WHEELCHAIR_ESCORT', basePricePaise: 19900, returnAddonPaise: 14900, perKmPaise: 3000, platformFeePercent: 15 },
    { assistanceType: 'STROLLER_AND_ELDER_ESCORT', basePricePaise: 17900, returnAddonPaise: 12900, perKmPaise: 2500, platformFeePercent: 15 },
    { assistanceType: 'VISUAL_GUIDANCE', basePricePaise: 18900, returnAddonPaise: 13900, perKmPaise: 2500, platformFeePercent: 15 },
    { assistanceType: 'HEARING_SUPPORT', basePricePaise: 15900, returnAddonPaise: 11900, perKmPaise: 2500, platformFeePercent: 15 },
    { assistanceType: 'COMPANION_ESCORT', basePricePaise: 13900, returnAddonPaise: 10900, perKmPaise: 2000, platformFeePercent: 15 },
  ];

  for (const rule of pricingRules) {
    await prisma.pricingRule.upsert({
      where: { assistanceType: rule.assistanceType },
      update: rule,
      create: rule,
    });
  }

  // 2. Demo Users (4 roles)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'admin@dadidadadrop.demo',
      passwordHash,
      fullName: 'Meera Kulkarni (Demo Admin)',
      phone: '+91-9820000001',
      role: 'ADMIN',
      preferredLanguage: 'en',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: 'Operations Command Hub, Shivajinagar',
    },
  });

  const partner = await prisma.user.upsert({
    where: { email: 'partner@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'partner@dadidadadrop.demo',
      passwordHash,
      fullName: 'Suresh Patil (Demo Parking Partner)',
      phone: '+91-9820000002',
      role: 'PARKING_PARTNER',
      preferredLanguage: 'mr',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: 'Deccan Civic Parking Trust, FC Road',
    },
  });

  const customer1 = await prisma.user.upsert({
    where: { email: 'customer@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'customer@dadidadadrop.demo',
      passwordHash,
      fullName: 'Ananya Deshmukh (Demo Customer)',
      phone: '+91-9820000003',
      role: 'CUSTOMER',
      preferredLanguage: 'en',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: '14 Prabhat Road, Deccan Gymkhana',
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: 'rohan@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'rohan@dadidadadrop.demo',
      passwordHash,
      fullName: 'Rohan Joshi (Demo Customer)',
      phone: '+91-9820000004',
      role: 'CUSTOMER',
      preferredLanguage: 'hi',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: '22 Kothrud Depot Road',
    },
  });

  // Emergency Contacts
  const existingEC = await prisma.emergencyContact.findFirst({
    where: { userId: customer1.id, name: 'Dr. Vikram Deshmukh' },
  });
  const ec1 =
    existingEC ||
    (await prisma.emergencyContact.create({
      data: {
        userId: customer1.id,
        name: 'Dr. Vikram Deshmukh',
        relationship: 'Son',
        phone: '+91-9820000103',
        isPrimary: true,
        notes: 'Family contact — call if handover code is unavailable',
      },
    }));

  // 3. Captains (2 verified & trained, 1 pending verification)
  const capUser1 = await prisma.user.upsert({
    where: { email: 'captain1@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'captain1@dadidadadrop.demo',
      passwordHash,
      fullName: 'Prakash Jadhav (Demo Captain)',
      phone: '+91-9820000011',
      role: 'CAPTAIN',
      preferredLanguage: 'mr',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: 'Sadashiv Peth',
    },
  });

  const capUser2 = await prisma.user.upsert({
    where: { email: 'captain2@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'captain2@dadidadadrop.demo',
      passwordHash,
      fullName: 'Sunita Pawar (Demo Captain)',
      phone: '+91-9820000012',
      role: 'CAPTAIN',
      preferredLanguage: 'hi',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: 'Aundh Road',
    },
  });

  const capUser3 = await prisma.user.upsert({
    where: { email: 'captain.pending@dadidadadrop.demo' },
    update: {},
    create: {
      email: 'captain.pending@dadidadadrop.demo',
      passwordHash,
      fullName: 'Amit Shinde (Pending Demo Captain)',
      phone: '+91-9820000013',
      role: 'CAPTAIN',
      preferredLanguage: 'en',
      isEmailVerified: true,
      city: 'Pune',
      addressLine: 'Camp Area',
    },
  });

  const captain1 = await prisma.captain.upsert({
    where: { userId: capUser1.id },
    update: {},
    create: {
      userId: capUser1.id,
      verificationStatus: 'VERIFIED',
      idDocumentType: 'Aadhaar (Masked)',
      idDocumentMasked: 'XXXX-XXXX-4821',
      backgroundCheckRef: 'BGV-DEMO-2026-001',
      backgroundCheckPassed: true,
      verifiedAt: new Date(Date.now() - 30 * 86400000),
      verifiedByAdminId: admin.id,
      isAvailable: true,
      currentLatitude: 18.5162,
      currentLongitude: 73.8415,
      lastLocationUpdatedAt: new Date(),
      serviceRadiusKm: 6.0,
      assistanceSkills: ['WALKING_SUPPORT', 'WHEELCHAIR_ESCORT', 'COMPANION_ESCORT', 'STROLLER_AND_ELDER_ESCORT'],
      languagesSpoken: ['mr', 'hi', 'en'],
      equipmentAvailable: ['Foldable Wheelchair', 'Walking Stick', 'Reflective Vest', 'Umbrella'],
      ratingAverage: 4.9,
      totalCompletedTrips: 42,
      totalEarningsPaise: 625000,
      bio: 'Patient, calm, and trained in senior walking assistance and wheelchair escort around Deccan and FC Road.',
    },
  });

  const captain2 = await prisma.captain.upsert({
    where: { userId: capUser2.id },
    update: {},
    create: {
      userId: capUser2.id,
      verificationStatus: 'VERIFIED',
      idDocumentType: 'Voter ID (Masked)',
      idDocumentMasked: 'MH/XX/XXX8392',
      backgroundCheckRef: 'BGV-DEMO-2026-002',
      backgroundCheckPassed: true,
      verifiedAt: new Date(Date.now() - 45 * 86400000),
      verifiedByAdminId: admin.id,
      isAvailable: true,
      currentLatitude: 18.5292,
      currentLongitude: 73.8475,
      lastLocationUpdatedAt: new Date(),
      serviceRadiusKm: 8.0,
      assistanceSkills: ['WALKING_SUPPORT', 'VISUAL_GUIDANCE', 'HEARING_SUPPORT', 'COMPANION_ESCORT', 'WHEELCHAIR_ESCORT'],
      languagesSpoken: ['hi', 'en', 'mr'],
      equipmentAvailable: ['Foldable Cane', 'Large-Print Card Holder', 'First-Aid Comfort Kit'],
      ratingAverage: 4.8,
      totalCompletedTrips: 31,
      totalEarningsPaise: 468000,
      bio: 'Experienced mobility companion specializing in visual guidance, hearing-friendly communication, and market escorts.',
    },
  });

  const captain3 = await prisma.captain.upsert({
    where: { userId: capUser3.id },
    update: {},
    create: {
      userId: capUser3.id,
      verificationStatus: 'UNDER_REVIEW',
      idDocumentType: 'Driving License (Masked)',
      idDocumentMasked: 'MH12-XXXX-9012',
      backgroundCheckRef: 'BGV-DEMO-PENDING',
      backgroundCheckPassed: false,
      isAvailable: false,
      currentLatitude: 18.5135,
      currentLongitude: 73.8780,
      serviceRadiusKm: 5.0,
      assistanceSkills: ['WALKING_SUPPORT', 'COMPANION_ESCORT'],
      languagesSpoken: ['en', 'hi'],
      equipmentAvailable: ['Umbrella'],
      ratingAverage: 5.0,
      totalCompletedTrips: 0,
      totalEarningsPaise: 0,
      bio: 'Applicant currently awaiting admin background check and training verification.',
    },
  });

  // Training Records for Captains
  const requiredModules = [
    { moduleCode: 'MOBILITY_ASSIST_101', moduleTitle: 'Non-Medical Mobility & Safe Walking Support', providerName: 'Dadi-Dada Academy' },
    { moduleCode: 'SENIOR_DIGNITY_CONSENT', moduleTitle: 'Dignity, Consent & Elder Autonomy', providerName: 'SilverCare Institute (Demo)' },
    { moduleCode: 'EMERGENCY_PROTOCOL', moduleTitle: 'Emergency Escalation & Safe Handover', providerName: 'Dadi-Dada Academy' },
  ];

  for (const cap of [captain1, captain2]) {
    for (const mod of requiredModules) {
      await prisma.captainTraining.upsert({
        where: { captainId_moduleCode: { captainId: cap.id, moduleCode: mod.moduleCode } },
        update: { status: 'APPROVED' },
        create: {
          captainId: cap.id,
          ...mod,
          certificateRef: `CERT-DEMO-${cap.id.slice(0, 6).toUpperCase()}-${mod.moduleCode}`,
          completedAt: new Date(Date.now() - 60 * 86400000),
          expiresAt: new Date(Date.now() + 300 * 86400000),
          status: 'APPROVED',
          reviewedByUserId: admin.id,
          reviewNotes: 'Verified during demo onboarding.',
        },
      });
    }
  }

  // Pending captain has only 1 pending module (ineligible for assignment!)
  await prisma.captainTraining.upsert({
    where: { captainId_moduleCode: { captainId: captain3.id, moduleCode: 'MOBILITY_ASSIST_101' } },
    update: {},
    create: {
      captainId: captain3.id,
      ...requiredModules[0],
      certificateRef: 'CERT-DEMO-PENDING-01',
      completedAt: new Date(Date.now() - 2 * 86400000),
      expiresAt: new Date(Date.now() + 360 * 86400000),
      status: 'PENDING',
    },
  });

  // 4. Parking Locations & Meeting Points (Pune Metro/Commercial hubs)
  const locationsData = [
    {
      code: 'PNQ-DECCAN-01',
      name: 'Deccan Gymkhana Civic Parking Plaza',
      address: 'Near Garware Bridge, Deccan Gymkhana, Pune 411004',
      city: 'Pune',
      area: 'Deccan Gymkhana',
      latitude: 18.5167,
      longitude: 73.8412,
      totalSlots: 120,
      availableSlots: 48,
      wheelchairFriendly: true,
      coveredParking: true,
      operatingHours: '06:30 - 22:30',
      baseFeePaise: 4000,
      approvalStatus: 'APPROVED',
      approvedAt: new Date(Date.now() - 20 * 86400000),
      approvedByAdminId: admin.id,
      nearbyDestinations: ['FC Road Market', 'Fergusson College Main Gate', 'Bal Gandharva Rang Mandir', 'Goodluck Chowk'],
      contactPhone: '+91-20-25500001',
      meetingPoints: [
        { name: 'Shade Bench Gate A', landmark: 'Beside Ground Floor Elevator', floorOrZone: 'Level 0 - East', latitude: 18.5169, longitude: 73.8415, hasSeating: true, hasShade: true, hasRamp: true, instructions: 'Wait on the teal-marked shaded bench near Gate A. Captain wears a teal vest and ID badge.' },
        { name: 'Ramp Pickup Bay B', landmark: 'Near Ticket Counter South', floorOrZone: 'Level 0 - South', latitude: 18.5164, longitude: 73.8410, hasSeating: true, hasShade: true, hasRamp: true, instructions: 'Dedicated wheelchair-accessible flat bay.' },
      ],
    },
    {
      code: 'PNQ-SHIVAJI-02',
      name: 'Shivajinagar Metro Park & Ride',
      address: 'Old Mumbai-Pune Road, Shivajinagar, Pune 411005',
      city: 'Pune',
      area: 'Shivajinagar',
      latitude: 18.5308,
      longitude: 73.8475,
      totalSlots: 200,
      availableSlots: 92,
      wheelchairFriendly: true,
      coveredParking: true,
      operatingHours: '06:00 - 23:00',
      baseFeePaise: 3000,
      approvalStatus: 'APPROVED',
      approvedAt: new Date(Date.now() - 18 * 86400000),
      approvedByAdminId: admin.id,
      nearbyDestinations: ['JM Road Shops', 'Pune Metro Station Concourse', 'Sancheti Hospital Walkway', 'Modern College Road'],
      contactPhone: '+91-20-25500002',
      meetingPoints: [
        { name: 'Metro Lift Lobby Point', landmark: 'Gate 2 Elevator Exit', floorOrZone: 'Concourse Drop Zone', latitude: 18.5310, longitude: 73.8477, hasSeating: true, hasShade: true, hasRamp: true, instructions: 'Level walkway directly beside the Metro lift.' },
      ],
    },
    {
      code: 'PNQ-TULSHIBAG-03',
      name: 'Mandai Heritage Multi-Level Parking',
      address: 'Shukrawar Peth, Near Mandai Plaza, Pune 411002',
      city: 'Pune',
      area: 'Mandai / Tulshibaug',
      latitude: 18.5122,
      longitude: 73.8562,
      totalSlots: 150,
      availableSlots: 37,
      wheelchairFriendly: true,
      coveredParking: true,
      operatingHours: '07:00 - 21:30',
      baseFeePaise: 4000,
      approvalStatus: 'APPROVED',
      approvedAt: new Date(Date.now() - 12 * 86400000),
      approvedByAdminId: admin.id,
      nearbyDestinations: ['Tulshibaug Market', 'DagduSheth Ganpati Temple', 'Laxmi Road Shopping Belt', 'Mahatma Phule Mandai'],
      contactPhone: '+91-20-25500003',
      meetingPoints: [
        { name: 'North Plaza Waiting Lounge', landmark: 'Opposite Security Desk', floorOrZone: 'Ground Floor', latitude: 18.5125, longitude: 73.8560, hasSeating: true, hasShade: true, hasRamp: true, instructions: 'Calm shaded waiting bay away from main market traffic.' },
      ],
    },
    {
      code: 'PNQ-KOREGAON-04',
      name: 'Koregaon Park Lane 5 Civic Lot (Pending)',
      address: 'Lane 5, Koregaon Park, Pune 411001',
      city: 'Pune',
      area: 'Koregaon Park',
      latitude: 18.5362,
      longitude: 73.8939,
      totalSlots: 60,
      availableSlots: 45,
      wheelchairFriendly: false,
      coveredParking: false,
      operatingHours: '08:00 - 22:00',
      baseFeePaise: 5000,
      approvalStatus: 'PENDING',
      nearbyDestinations: ['North Main Road Cafes', 'Osho Teerth Park Gate'],
      contactPhone: '+91-20-25500004',
      meetingPoints: [
        { name: 'Entrance Security Booth', landmark: 'Main Gate', floorOrZone: 'Ground', latitude: 18.5361, longitude: 73.8938, hasSeating: false, hasShade: true, hasRamp: false, instructions: 'Pending accessibility ramp audit.' },
      ],
    },
  ];

  const seededLocations = [];
  for (const loc of locationsData) {
    const { meetingPoints, ...locFields } = loc;
    const savedLoc = await prisma.parkingLocation.upsert({
      where: { code: loc.code },
      update: {},
      create: { ...locFields, partnerId: partner.id },
    });
    const savedMPs = [];
    for (const mp of meetingPoints) {
      const savedMP = await prisma.meetingPoint.upsert({
        where: { parkingLocationId_name: { parkingLocationId: savedLoc.id, name: mp.name } },
        update: {},
        create: { ...mp, parkingLocationId: savedLoc.id },
      });
      savedMPs.push(savedMP);
    }
    seededLocations.push({ loc: savedLoc, meetingPoints: savedMPs });
  }

  // 5. Seed one completed demo booking + trip + payment + feedback for analytics & history
  const existingBooking = await prisma.booking.findUnique({ where: { bookingCode: 'DDD-DEMO-1001' } });
  if (!existingBooking) {
    const p1 = await prisma.passenger.create({
      data: {
        fullName: 'Savitri Deshmukh (Demo Passenger)',
        ageGroup: '70-79',
        preferredLanguage: 'mr',
        mobilityNotes: 'Prefers slow pace and shaded walkways. Uses a light walking stick.',
        assistanceRequired: 'WALKING_SUPPORT',
        usesWalkingAid: true,
        usesWheelchair: false,
        hasSmartphone: false,
        authorizedRecipient: 'Ananya Deshmukh',
        recipientPhoneMasked: '+91-98****0003',
        recipientRelation: 'Daughter',
      },
    });

    const loc0 = seededLocations[0];
    const b1 = await prisma.booking.create({
      data: {
        bookingCode: 'DDD-DEMO-1001',
        customerId: customer1.id,
        captainId: captain1.id,
        parkingLocationId: loc0.loc.id,
        meetingPointId: loc0.meetingPoints[0].id,
        passengerId: p1.id,
        emergencyContactId: ec1.id,
        destinationName: 'Bal Gandharva Rang Mandir',
        destinationAddress: 'JM Road, Shivajinagar, Pune',
        destinationLatitude: 18.5221,
        destinationLongitude: 73.8458,
        assistanceType: 'WALKING_SUPPORT',
        includeReturn: true,
        scheduledStartAt: new Date(Date.now() - 2 * 86400000),
        scheduledReturnAt: new Date(Date.now() - 2 * 86400000 + 3 * 3600000),
        distanceKm: 0.7,
        estimatedPricePaise: 28550,
        status: 'COMPLETED',
        assignmentScore: 93.5,
        assignmentBreakdown: {
          distance: 23.5,
          competencyMatch: 25,
          trainingDepth: 15,
          rating: 15,
          workloadBalance: 10,
          customerPreference: 5,
        },
        captainAcceptedAt: new Date(Date.now() - 2 * 86400000 - 15 * 60000),
        completedAt: new Date(Date.now() - 2 * 86400000 + 3.5 * 3600000),
        authorizedRecipientName: 'Ananya Deshmukh',
        authorizedRecipientPhone: '+91-9820000003',
        printedCardRequested: true,
      },
    });

    const outboundTrip = await prisma.trip.create({
      data: {
        tripCode: 'TRP-DEMO-1001-OUT',
        bookingId: b1.id,
        captainId: captain1.id,
        legType: 'OUTBOUND',
        status: 'COMPLETED',
        metPassengerAt: new Date(Date.now() - 2 * 86400000),
        consentRecordedAt: new Date(Date.now() - 2 * 86400000 + 2 * 60000),
        startedAt: new Date(Date.now() - 2 * 86400000 + 3 * 60000),
        arrivedAt: new Date(Date.now() - 2 * 86400000 + 18 * 60000),
        completedAt: new Date(Date.now() - 2 * 86400000 + 20 * 60000),
        dropoffNotes: 'Escorted comfortably to shaded theatre lobby entrance.',
        recipientVerified: true,
        captainPayoutPaise: 12665,
      },
    });

    await prisma.handoverVerification.create({
      data: {
        tripId: outboundTrip.id,
        verifyingCaptainId: captain1.id,
        tokenHash: sha256('DEMO-USED-TOKEN-1001'),
        otpHash: sha256('123456'),
        manualCardCode: 'CARD-1001',
        method: 'MANUAL_CODE_AND_OTP',
        status: 'VERIFIED',
        expiresAt: new Date(Date.now() - 86400000),
        usedAt: new Date(Date.now() - 2 * 86400000 + 20 * 60000),
        attemptCount: 1,
        verifiedRecipientName: 'Ananya Deshmukh',
        recipientRelation: 'Daughter',
        passengerConsentGiven: true,
      },
    });

    await prisma.consentRecord.create({
      data: {
        bookingId: b1.id,
        tripId: outboundTrip.id,
        recordedById: capUser1.id,
        scope: 'OUTBOUND_ESCORT',
        granted: true,
        consentText: 'Passenger confirmed comfort and voluntary consent for non-medical walking escort.',
        passengerMethod: 'VERBAL_CONFIRMED',
      },
    });

    await prisma.payment.create({
      data: {
        bookingId: b1.id,
        userId: customer1.id,
        idempotencyKey: 'IDEMP-DEMO-1001',
        provider: 'RAZORPAY',
        mode: 'test',
        providerOrderId: 'order_demo_1001',
        providerPaymentId: 'pay_demo_1001',
        providerSignature: 'demo_verified_signature',
        amountPaise: 28550,
        currency: 'INR',
        status: 'CAPTURED',
        webhookVerified: true,
        paidAt: new Date(Date.now() - 2 * 86400000 - 30 * 60000),
      },
    });

    await prisma.feedback.create({
      data: {
        bookingId: b1.id,
        tripId: outboundTrip.id,
        customerId: customer1.id,
        rating: 5,
        safetyRating: 5,
        patienceRating: 5,
        comment: 'Prakash ji was so gentle and patient with my mother. We parked safely without crowding JM Road!',
        isComplaint: false,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorRole: 'ADMIN',
        action: 'SEED_INITIALIZED',
        entityType: 'System',
        metadata: { note: 'Demo seed data loaded successfully' },
      },
    });
  }

  // Seed one active demo booking for customer2 so Admin & Customer dashboards look alive
  const existingBooking2 = await prisma.booking.findUnique({ where: { bookingCode: 'DDD-DEMO-1002' } });
  if (!existingBooking2) {
    const p2 = await prisma.passenger.create({
      data: {
        fullName: 'Govind Joshi (Demo Passenger)',
        ageGroup: '80+',
        preferredLanguage: 'hi',
        mobilityNotes: 'Uses wheelchair for distances over 100m.',
        assistanceRequired: 'WHEELCHAIR_ESCORT',
        usesWheelchair: true,
        usesWalkingAid: false,
        hasSmartphone: false,
        authorizedRecipient: 'Rohan Joshi',
        recipientPhoneMasked: '+91-98****0004',
        recipientRelation: 'Son',
      },
    });

    const loc1 = seededLocations[1];
    await prisma.booking.create({
      data: {
        bookingCode: 'DDD-DEMO-1002',
        customerId: customer2.id,
        parkingLocationId: loc1.loc.id,
        meetingPointId: loc1.meetingPoints[0].id,
        passengerId: p2.id,
        destinationName: 'JM Road Shops',
        destinationAddress: 'Jangli Maharaj Road, Pune',
        destinationLatitude: 18.5260,
        destinationLongitude: 73.8442,
        assistanceType: 'WHEELCHAIR_ESCORT',
        includeReturn: true,
        scheduledStartAt: new Date(Date.now() + 2 * 3600000),
        distanceKm: 0.6,
        estimatedPricePaise: 36300,
        status: 'SEARCHING_CAPTAIN',
        specialInstructions: 'Please bring foldable wheelchair to Metro Lift Lobby.',
        authorizedRecipientName: 'Rohan Joshi',
        authorizedRecipientPhone: '+91-9820000004',
        printedCardRequested: true,
      },
    });
  }

  await prisma.notification.createMany({
    data: [
      {
        userId: customer1.id,
        type: 'BOOKING',
        title: 'Welcome to Dadi-Dada Drop',
        message: 'Your demo account is ready. Try booking an approved parking escort!',
        actionUrl: '/customer/book',
      },
      {
        userId: admin.id,
        type: 'SAFETY',
        title: 'Pending approvals need review',
        message: '1 parking location (Koregaon Park) and 1 captain applicant await review.',
        actionUrl: '/admin/parking',
      },
    ],
    skipDuplicates: true,
  });

  console.log('Seed complete!');
  console.log('Demo Accounts (password for all: DemoPassword@123):');
  console.log('  Admin:           admin@dadidadadrop.demo');
  console.log('  Parking Partner: partner@dadidadadrop.demo');
  console.log('  Customer:        customer@dadidadadrop.demo');
  console.log('  Captain 1 (OK):  captain1@dadidadadrop.demo');
  console.log('  Captain 2 (OK):  captain2@dadidadadrop.demo');
  console.log('  Captain Pending: captain.pending@dadidadadrop.demo');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
