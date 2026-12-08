import {
  User,
  Province,
  Event,
  Hall,
  Booth,
  BoothLeaseRecord,
  Workspace,
  Representative,
  Lead,
  FollowupSettings,
  ProPackage,
  PackagePurchase,
  SmsPanelSettings,
  SmsTemplate,
  SmsLog,
  EventAttendee,
  PhysicalCard,
  LoginAttempt,
  OfflineQueueItem,
  BadgeType,
  FollowupStatus,
  EventInviteSmsConfig,
} from './types';

export const PROVINCES: Province[] = [
  { id: 'azarbaijan-sharghi', name: 'آذربایجان شرقی' },
  { id: 'tehran', name: 'تهران' },
  { id: 'isfahan', name: 'اصفهان' },
  { id: 'khorasan-razavi', name: 'خراسان رضوی' },
  { id: 'fars', name: 'فارس' },
  { id: 'khuzestan', name: 'خوزستان' },
  { id: 'mazandaran', name: 'مازندران' },
  { id: 'alborz', name: 'البرز' },
];

export const PRO_PACKAGES: ProPackage[] = [
  {
    id: 'pack-100',
    leadsCount: 100,
    price: 450000,
    title: 'بسته پایه (۱۰۰ لید)',
    isSample: true,
  },
  {
    id: 'pack-300',
    leadsCount: 300,
    price: 1100000,
    title: 'بسته استاندارد (۳۰۰ لید)',
    isSample: true,
  },
  {
    id: 'pack-500',
    leadsCount: 500,
    price: 1800000,
    title: 'بسته حرفه‌ای (۵۰۰ لید)',
    isSample: true,
  },
];

export const DEFAULT_SMS_TEMPLATES: SmsTemplate[] = [
  {
    id: 'tpl-welcome',
    type: 'welcome',
    title: 'پیامک خوش‌آمدگویی لید',
    text: 'از حضور شما در غرفه {booth} سپاسگزاریم. کاتالوگ و اطلاعات بیشتر در لینک زیر: https://rowalead.ir/b/{booth}',
    isActive: true,
  },
  {
    id: 'tpl-reminder',
    type: 'reminder',
    title: 'پیامک یادآور غرفه‌دار بدون استفاده',
    text: 'مدیر محترم {company}، سیستم ثبت لید روالید برای غرفه شما فعال است. هم‌اکنون وارد شوید و لیدهای نمایشگاه را بدون محدودیت ذخیره کنید.',
    isActive: true,
  },
  {
    id: 'tpl-invite',
    type: 'invite',
    title: 'قالب رسمی دعوت به بازدید',
    text: 'بازدیدکننده گرامی، غرفه {booth_name} در {hall_name} (کد {booth_code}) مقدم شما را گرامی می‌دارد.',
    isActive: true,
  },
  {
    id: 'tpl-invite-vip',
    type: 'invite',
    title: 'قالب دعوت ویژه VIP و تخفیف',
    text: 'مهمان ارجمند، غرفه {booth_name} مستقر در {hall_name} شما را به بازدید اختصاصی و دریافت هدایای نمایشگاهی دعوت می‌کند.',
    isActive: true,
  },
  {
    id: 'tpl-invite-short',
    type: 'invite',
    title: 'قالب کوتاه و راهنما',
    text: 'دیدار از غرفه {booth_name} در {hall_name} (کد {booth_code}). منتظر حضور شما هستیم.',
    isActive: true,
  },
];

export interface MockDatabase {
  provinces: Province[];
  users: User[];
  events: Event[];
  halls: Hall[];
  booths: Booth[];
  workspaces: Workspace[];
  representatives: Representative[];
  leads: Lead[];
  followupSettings: FollowupSettings[];
  packages: ProPackage[];
  purchases: PackagePurchase[];
  smsPanelSettings: SmsPanelSettings[];
  smsTemplates: SmsTemplate[];
  smsLogs: SmsLog[];
  eventAttendees: EventAttendee[];
  physicalCards: PhysicalCard[];
  loginAttempts: Record<string, LoginAttempt>;
  offlineQueue: OfflineQueueItem[];
  eventInviteConfigs?: Record<string, EventInviteSmsConfig>;
}

const STORAGE_KEY = 'rowalead_mock_db_v2';

/** لید نمونه برای غرفه ۱۱۷ و فضای کاری اصفهان (exh-2) */
function createSeedExh2SpaceLeads(users: User[]): Lead[] {
  const badges: BadgeType[] = ['hot', 'warm', 'cold'];
  const statuses: FollowupStatus[] = ['none', 'followed_up', 'in_dialogue', 'meeting', 'lost', 'cancelled'];
  const spaces = [
    { key: 'booth17', count: 18, place: { boothId: 'booth-17', eventId: 'event-tehran-elecomp' }, title: 'نمایشگاه الکامپ تهران' },
    { key: 'ws3', count: 12, place: { workspaceId: 'ws-3' }, title: 'انبار و دفتر اصفهان' },
  ];
  return spaces.flatMap((space) =>
    Array.from({ length: space.count }, (_, i) => {
      const part = users.find((u) => u.id === `part-${i + 1}`) || users[5];
      const date = new Date(Date.now() - (i + 1) * 5 * 3600 * 1000).toISOString();
      return {
        id: `lead-${space.key}-${i + 1}`,
        participantUserId: part.id,
        ownerExhibitorId: 'exh-2',
        collectedByUserId: 'user-rep-4',
        collectedByName: 'سحر اکبری',
        ...space.place,
        leadName: `${part.name} ${part.family || ''}`.trim(),
        leadPhone: part.phone,
        provinceId: part.provinceId,
        badge: badges[i % 3],
        badgeUpdatedAt: date,
        followupStatus: statuses[i % statuses.length],
        followupStatusUpdatedAt: date,
        notes: 'درخواست کاتالوگ و تماس بعدی',
        createdAt: date,
        scanHistory: [{ date, eventOrWorkspaceTitle: space.title, repName: 'سحر اکبری' }],
        isDuplicate: false,
        isLocked: false,
      };
    })
  );
}

/** ثبت‌کننده لیدهای نمونه exh-2 بین چند نفر پخش می‌شود */
function assignSeedExh2Collectors(leads: Lead[]): boolean {
  const collectors = [
    { id: 'user-rep-4', name: 'سحر اکبری' },
    { id: 'user-rep-5', name: 'نوید فرجی' },
    { id: 'exh-2', name: 'مهدی کریمی (صاحب غرفه)' },
  ];
  let changed = false;
  leads
    .filter((l) => l.ownerExhibitorId === 'exh-2' && /^lead-((booth17|ws3)-\d+|\d{1,3})$/.test(l.id))
    .forEach((l, i) => {
      const who = collectors[(i * 2 + Math.floor(i / 4)) % collectors.length];
      if (l.collectedByName === who.name) return;
      l.collectedByUserId = who.id;
      l.collectedByName = who.name;
      l.scanHistory.forEach((h) => (h.repName = who.name));
      changed = true;
    });
  return changed;
}

const SEED_NOTES = [
  'درخواست پیش‌فاکتور برای قطعات ریخته‌گری',
  'قیمت عمده و شرایط پرداخت را پرسید',
  'کاتالوگ محصولات برایش ارسال شود',
  'هفته بعد برای بازدید کارخانه تماس بگیریم',
  'به دنبال نمایندگی فروش در استان خودش است',
  'بودجه خرید را تا پایان فصل تأمین می‌کند',
  'نمونه محصول خواسته است',
  'مدیر خرید شرکت است؛ تصمیم‌گیرنده اصلی',
  'در حال مقایسه با دو تأمین‌کننده دیگر',
  'جلسه حضوری در دفتر تهران هماهنگ شود',
  'سؤال فنی درباره گارانتی و خدمات پس از فروش داشت',
  'فعلاً نیاز ندارد؛ سه ماه دیگر پیگیری شود',
  'تخفیف خرید اول را مطرح کرد',
];

/** یادداشت‌های تکراری لیدهای نمونه متنوع می‌شوند (یادداشت‌های ویرایش‌شده دست نمی‌خورند) */
function diversifySeedNotes(leads: Lead[]): boolean {
  const defaults = /^(درخواست پیش‌فاکتور رسمی برای قطعات ریخته‌گری|درخواست کاتالوگ و تماس بعدی|یادداشت لید شماره \d+|علاقه‌مند به مشاوره پیاده‌سازی هوش مصنوعی|قرار جلسه دوشنبه ساعت ۱۰ صبح در محل غرفه)$/;
  let changed = false;
  leads.forEach((l, i) => {
    if (!defaults.test(l.notes)) return;
    l.notes = SEED_NOTES[(i * 5) % SEED_NOTES.length];
    changed = true;
  });
  return changed;
}

function createSeedExh1Purchase(): PackagePurchase {
  return {
    id: 'pur-exh-1',
    exhibitorId: 'exh-1',
    packageId: 'pack-100',
    leadsCount: 100,
    amount: 450000,
    status: 'success',
    date: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    gateway: 'زرین‌پال',
    referenceCode: 'ZP-88492001',
  };
}

function createSeedFinanceUser(): User {
  return {
    id: 'user-finance-1',
    phone: '09120000002',
    name: 'سارا',
    family: 'مالی‌پور',
    password: 'finance',
    roles: ['finance'],
    qrCode: 'QR-FIN-001',
    isProfileComplete: true,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Builds the realistic initial seed database.
 */
function createInitialSeed(): MockDatabase {
  const now = new Date();
  const past3Days = new Date(now.getTime() - 3 * 24 * 3600 * 1000).toISOString();
  const future5Days = new Date(now.getTime() + 5 * 24 * 3600 * 1000).toISOString();
  const past30Hours = new Date(now.getTime() - 30 * 3600 * 1000).toISOString();
  const past4Hours = new Date(now.getTime() - 4 * 3600 * 1000).toISOString();

  // Users
  const users: User[] = [
    // Superadmin
    {
      id: 'user-superadmin',
      phone: '09120000001',
      name: 'مدیر کل',
      family: 'سامانه روالید',
      password: 'admin',
      roles: ['superadmin'],
      qrCode: 'QR-ADMIN-001',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Finance (اسپک ۰۱۷)
    createSeedFinanceUser(),
    // Exhibition Manager (Tabriz) - Full Permissions
    {
      id: 'user-exh-tabriz',
      phone: '09141112233',
      name: 'محمد',
      family: 'صادقی',
      title: 'مدیر کل نمایشگاه',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: true,
        canDeactivate: true,
      },
      qrCode: 'QR-EXH-001',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Exhibition Manager (Tehran)
    {
      id: 'user-exh-tehran',
      phone: '09121112233',
      name: 'علیرضا',
      family: 'تهرانی',
      title: 'مدیر کل نمایشگاه',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'tehran',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: true,
        canDeactivate: true,
      },
      qrCode: 'QR-EXH-002',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Active Staff 1 (East Azerbaijan)
    {
      id: 'user-exh-staff-1',
      phone: '09142223344',
      name: 'فرهاد',
      family: 'نیکنام',
      title: 'مدیر داخلی رویدادها',
      ownerId: 'user-exh-tabriz',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: false,
        canDeactivate: false,
      },
      qrCode: 'QR-STAFF-001',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Active Staff 2 (East Azerbaijan)
    {
      id: 'user-exh-staff-2',
      phone: '09143334455',
      name: 'سمیرا',
      family: 'افشار',
      title: 'مسئول سالن‌ها و غرفه‌ها',
      ownerId: 'user-exh-tabriz',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: false,
        canView: true,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      },
      qrCode: 'QR-STAFF-002',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Active Staff 3 (Mock test user with password)
    {
      id: 'user-exh-staff-3',
      phone: '09144445566',
      name: 'نیما',
      family: 'پناهی',
      title: 'اپراتور رویداد (تست)',
      ownerId: 'user-exh-tabriz',
      password: '1234',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: false,
        canDeactivate: false,
      },
      qrCode: 'QR-STAFF-003',
      isProfileComplete: true,
      status: 'active',
      createdAt: past3Days,
    },
    // Exhibition Staff Deactivated >24h (Used in business rule tests)
    {
      id: 'user-exh-deact-old',
      phone: '09149998877',
      name: 'کامران',
      family: 'جعفری',
      title: 'مسئول ثبت‌نام و پذیرش',
      ownerId: 'user-exh-001',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: true,
        canDelete: false,
        canDeactivate: false,
      },
      qrCode: 'QR-EXH-003',
      isProfileComplete: true,
      status: 'inactive',
      deactivatedAt: past30Hours,
      createdAt: past3Days,
    },
    // Exhibition Staff Deactivated <24h (Used in business rule tests)
    {
      id: 'user-exh-deact-new',
      phone: '09149998866',
      name: 'سهراب',
      family: 'فرهادی',
      title: 'کارشناس پذیرش',
      ownerId: 'user-exh-001',
      password: 'admin',
      roles: ['exhibition_user'],
      provinceId: 'azarbaijan-sharghi',
      exhibitionPermissions: {
        canCreate: true,
        canView: true,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      },
      qrCode: 'QR-EXH-004',
      isProfileComplete: true,
      status: 'inactive',
      deactivatedAt: past4Hours,
      createdAt: past3Days,
    },
  ];

  // 15 Exhibitors
  const exhibitorCompanies = [
    { id: 'exh-1', name: 'فرهاد', family: 'نادری', company: 'شرکت نوآوران ارتباطات رایان', phone: '09121000001', leadsTarget: 75 },
    { id: 'exh-2', name: 'مهدی', family: 'کریمی', company: 'صنایع فولاد و ماشین‌آلات پارس', phone: '09121000002', leadsTarget: 35 },
    { id: 'exh-3', name: 'سارا', family: 'احمدی', company: 'توسعه هوش مصنوعی پایا', phone: '09121000003', leadsTarget: 20 },
    { id: 'exh-4', name: 'بابک', family: 'رضایی', company: 'تجهیزات صنعتی آذربایجان', phone: '09141000004', leadsTarget: 10 },
    { id: 'exh-5', name: 'امیر', family: 'صالحی', company: 'پتروشیمی سپهر خلیج فارس', phone: '09171000005', leadsTarget: 0 }, // 0 leads!
    { id: 'exh-6', name: 'ندا', family: 'موسوی', company: 'شرکت نرم‌افزاری داده‌پردازان اصفهان', phone: '09131000006', leadsTarget: 0 }, // 0 leads!
    { id: 'exh-7', name: 'پیمان', family: 'رحیمی', company: 'صنایع بسته‌بندی نوین خاورمیانه', phone: '09121000007', leadsTarget: 0 },
    { id: 'exh-8', name: 'رضا', family: 'عظیمی', company: 'الکترونیک پیشرفته باران', phone: '09151000008', leadsTarget: 0 },
    { id: 'exh-9', name: 'کیوان', family: 'طاهری', company: 'تجهیزات پزشکی سینا طب', phone: '09121000009', leadsTarget: 0 },
    { id: 'exh-10', name: 'نگار', family: 'روشن', company: 'گروه بازرگانی آریا تجارت کاسپین', phone: '09111000010', leadsTarget: 0 },
    { id: 'exh-11', name: 'حمید', family: 'شجاعی', company: 'انرژی‌های پاک خورشیدی مهر', phone: '09121000011', leadsTarget: 0 },
    { id: 'exh-12', name: 'شیرین', family: 'جلالی', company: 'داروسازی سلامت‌گستر پارس', phone: '09121000012', leadsTarget: 0 },
    { id: 'exh-13', name: 'مسعود', family: 'قاسمی', company: 'کاشی و سرامیک پرسپولیس', phone: '09131000013', leadsTarget: 0 },
    { id: 'exh-14', name: 'داوود', family: 'مرادی', company: 'سیستم‌های امنیتی دیده‌بان برتر', phone: '09121000014', leadsTarget: 0 },
    { id: 'exh-15', name: 'عبدالرضا', family: 'حسینی‌نیا', company: 'شرکت بین‌المللی توسعه فناوری‌های هوشمند پیشگامان عصر ارتباطات و نوآوری داده‌های بزرگ ایرانیان', phone: '09121000015', leadsTarget: 0 },
  ];

  exhibitorCompanies.forEach((e) => {
    users.push({
      id: e.id,
      phone: e.phone,
      name: e.name,
      family: e.family,
      companyName: e.company,
      password: 'admin',
      roles: ['exhibitor'],
      provinceId: 'azarbaijan-sharghi',
      qrCode: `QR-${e.id.toUpperCase()}`,
      isProfileComplete: true,
      status: 'active',
      createdAt: e.id === 'exh-4' ? new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString() : past3Days,
    });
  });

  // 6 Representatives
  const repsData = [
    { id: 'rep-1', name: 'علی', family: 'کاظمی', phone: '09351110001', ownerId: 'exh-1', scope: 'all' as const, canView: true },
    { id: 'rep-2', name: 'مریم', family: 'قنبری', phone: '09351110002', ownerId: 'exh-1', scope: 'self' as const, canView: true },
    { id: 'rep-3', name: 'حسین', family: 'وفایی', phone: '09351110003', ownerId: 'exh-1', scope: 'self' as const, canView: false },
    { id: 'rep-4', name: 'سحر', family: 'اکبری', phone: '09351110004', ownerId: 'exh-2', scope: 'all' as const, canView: true },
    { id: 'rep-5', name: 'نوید', family: 'فرجی', phone: '09351110005', ownerId: 'exh-2', scope: 'self' as const, canView: false },
    { id: 'rep-6', name: 'امیرحسین', family: 'سعیدی', phone: '09351110006', ownerId: 'exh-1', scope: 'self' as const, canView: false, inactive: true },
  ];

  const representatives: Representative[] = [];

  repsData.forEach((r) => {
    const repUserId = `user-${r.id}`;
    users.push({
      id: repUserId,
      ownerId: r.ownerId,
      phone: r.phone,
      name: r.name,
      family: r.family,
      password: 'admin',
      roles: ['rep'],
      qrCode: `QR-${r.id.toUpperCase()}`,
      isProfileComplete: true,
      status: r.inactive ? 'inactive' : 'active',
      createdAt: past3Days,
    });

    representatives.push({
      id: r.id,
      ownerId: r.ownerId,
      userId: repUserId,
      name: `${r.name} ${r.family}`,
      phone: r.phone,
      assignedWorkspaceIds: ['ws-1'],
      assignedBoothIds: ['booth-1'],
      canViewDashboard: r.canView,
      dashboardScope: r.scope,
      status: r.inactive ? 'inactive' : 'active',
      hasRecordedData: true,
      createdAt: past3Days,
    });
  });

  // 120 Participants
  const firstNames = ['علی', 'محمد', 'رضا', 'حسین', 'امیر', 'مهدی', 'علیرضا', 'سعید', 'احسان', 'میلاد', 'سارا', 'فاطمه', 'زهرا', 'مریم', 'نرگس', 'الهام', 'سپیده', 'نیلوفر', 'آرزو', 'ندا'];
  const lastNames = ['محمدی', 'احمدی', 'حسینی', 'رضایی', 'کریمی', 'موسوی', 'جعفری', 'صادقی', 'حیدری', 'مرادی', 'ابراهیمی', 'طاهری', 'کاظمی', 'رحیمی', 'قاسمی', 'اکبری', 'باقری', 'نوروزی', 'پاشایی', 'غفاری'];

  for (let i = 1; i <= 120; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[i % lastNames.length];
    const phone = `0990${(1000000 + i).toString().slice(1)}`;
    const prov = PROVINCES[i % PROVINCES.length].id;
    const isProfileComplete = i !== 120; // 120 has incomplete profile for testing!

    users.push({
      id: `part-${i}`,
      phone,
      name: fn,
      family: isProfileComplete ? ln : '',
      password: 'admin',
      roles: ['participant'],
      provinceId: isProfileComplete ? prov : undefined,
      instagram: i % 3 === 0 ? `@${fn.toLowerCase()}_${i}` : undefined,
      linkedin: i % 4 === 0 ? `linkedin.com/in/user-${i}` : undefined,
      telegram: i % 5 === 0 ? `@user_${i}` : undefined,
      qrCode: `QR-PARTICIPANT-${i.toString().padStart(3, '0')}`,
      isProfileComplete,
      status: 'active',
      createdAt: past3Days,
    });
  }

  // 4 Events
  const events: Event[] = [
    {
      id: 'event-tabriz-industry',
      title: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      editionNumber: 28,
      startDate: past3Days,
      endDate: future5Days,
      provinceId: 'azarbaijan-sharghi',
      manualAddress: 'تبریز، کیلومتر ۳ جاده تبریز-تهران، محل دائمی نمایشگاه‌های بین‌المللی تبریز',
      description: 'بزرگترین گردهمایی صنایع سنگین، ماشین‌افزار و خطوط تولید شمال غرب کشور.',
      status: 'started',
      creatorUserId: 'user-exh-tabriz',
      createdAt: past3Days,
    },
    {
      id: 'event-tehran-elecomp',
      title: 'سی‌امین نمایشگاه بین‌المللی الکامپ و فناوری اطلاعات تهران',
      editionNumber: 30,
      startDate: future5Days,
      endDate: new Date(now.getTime() + 9 * 24 * 3600 * 1000).toISOString(),
      provinceId: 'tehran',
      manualAddress: 'تهران، بزرگراه شهید چمران، محل دائمی نمایشگاه‌های بین‌المللی تهران',
      description: 'نمایشگاه تخصصی نرم‌افزار، هوش مصنوعی، فناوری‌های مالی و خدمات ابری.',
      status: 'not_started',
      creatorUserId: 'user-exh-tehran',
      createdAt: past3Days,
    },
    {
      id: 'event-fars-oil',
      title: 'پانزدهمین نمایشگاه بین‌المللی نفت، گاز و پتروشیمی فارس',
      editionNumber: 15,
      startDate: new Date(now.getTime() + 20 * 24 * 3600 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 24 * 24 * 3600 * 1000).toISOString(),
      provinceId: 'fars',
      manualAddress: 'شیراز، شهرک گلستان، بزرگراه پیامبر اعظم، محل دائمی نمایشگاه‌های بین‌المللی فارس',
      description: 'رویداد تخصصی صنایع بالادستی و پایین‌دستی نفت و گاز (در حال تدوین).',
      status: 'draft',
      creatorUserId: 'user-superadmin',
      createdAt: past3Days,
    },
    {
      id: 'event-isfahan-furniture',
      title: 'نهمین نمایشگاه جامع مبلمان و دکوراسیون داخلی اصفهان',
      editionNumber: 9,
      startDate: new Date(now.getTime() + 12 * 24 * 3600 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 16 * 24 * 3600 * 1000).toISOString(),
      provinceId: 'isfahan',
      manualAddress: 'اصفهان، پل شهرستان، کمربندی شرق، محل دائمی نمایشگاه‌های اصفهان',
      description: 'برترین تولیدکنندگان مبلمان منزل و اداری کشور.',
      status: 'not_started',
      creatorUserId: 'user-superadmin',
      createdAt: past3Days,
    },
  ];

  // 10 Halls
  const halls: Hall[] = [
    { id: 'hall-1', eventId: 'event-tabriz-industry', name: 'سالن امیرکبیر', activities: ['ماشین‌افزار', 'صنایع سنگین'], status: 'active' },
    { id: 'hall-2', eventId: 'event-tabriz-industry', name: 'سالن پروین اعتصامی', activities: ['اتوماسیون صنعتی', 'ابزار دقیق'], status: 'active' },
    { id: 'hall-3', eventId: 'event-tabriz-industry', name: 'سالن شهریار', activities: ['تجهیزات هیدرولیک', 'پنوماتیک'], status: 'active' },
    { id: 'hall-4', eventId: 'event-tabriz-industry', name: 'سالن آذربایجان', activities: ['مواد اولیه'], status: 'inactive' },
    { id: 'hall-5', eventId: 'event-tehran-elecomp', name: 'سالن میلاد ۳۸', activities: ['نرم‌افزار سازمانی', 'ERP'], status: 'active' },
    { id: 'hall-6', eventId: 'event-tehran-elecomp', name: 'سالن خلیج فارس ۴۴', activities: ['هوش مصنوعی', 'استارتاپ‌ها'], status: 'active' },
    { id: 'hall-7', eventId: 'event-tehran-elecomp', name: 'سالن ۳۱', activities: ['سخت‌افزار و شبکه'], status: 'active' },
    { id: 'hall-8', eventId: 'event-fars-oil', name: 'سالن بهار', activities: ['اکتشاف و حفاری'], status: 'active' },
    { id: 'hall-9', eventId: 'event-fars-oil', name: 'سالن سرو', activities: ['لوله و اتصالات نفت'], status: 'active' },
    { id: 'hall-10', eventId: 'event-isfahan-furniture', name: 'سالن نقش جهان', activities: ['مبلمان استیل و مدرن'], status: 'active' },
  ];

  // 30 Booths
  const booths: Booth[] = [];
  const boothBrands = ['رایان تک', 'پارس فولاد', 'پایا هوش', 'صنعت سهند', 'پترو سپهر', 'داده اصفهان', 'خاورمیانه پک', 'باران الکتریک', 'سینا طب', 'کاسپین'];

  const pastCompanies = [
    { company: 'صنایع مهندسی پیشرو آریا', ceo: 'مهندس بهرام کمالی', phone: '09123332211', brand: 'پیشرو آریا' },
    { company: 'تجهیزات الکترونیک و اتوماسیون سهند', ceo: 'دکتر مسعود حیدری', phone: '09142225566', brand: 'سهند تک' },
    { company: 'گروه صنعتی فناوری البرز', ceo: 'علی قنبری', phone: '09134448899', brand: 'البرز تک' },
    { company: 'شرکت راهکارهای ابری پایتخت', ceo: 'مهسا رستمی', phone: '09127773344', brand: 'کلود پایتخت' },
    { company: 'فناوران نوین شیمی پارسیان', ceo: 'حسین جلیلی', phone: '09175551122', brand: 'نوین شیمی' },
    { company: 'سامانه‌های یکپارچه کاسپین', ceo: 'فرناز شمس', phone: '09118889900', brand: 'کاسپین سیستم' },
  ];

  for (let b = 1; b <= 30; b++) {
    const hallIndex = (b - 1) % halls.length;
    const hall = halls[hallIndex];
    const exh = exhibitorCompanies[(b - 1) % exhibitorCompanies.length];
    const brand = boothBrands[(b - 1) % boothBrands.length];

    const currentEv = events.find((ev) => ev.id === hall.eventId);
    const eventTitle = currentEv?.title || 'نمایشگاه بین‌المللی تبریز';
    const currentEdition = currentEv?.editionNumber || 28;
    const currentStart = currentEv?.startDate || past3Days;
    const currentEnd = currentEv?.endDate || future5Days;

    const past1 = pastCompanies[(b - 1) % pastCompanies.length];
    const past2 = pastCompanies[(b + 1) % pastCompanies.length];

    const prevYearStart = new Date(new Date(currentStart).getTime() - 365 * 24 * 3600 * 1000).toISOString();
    const prevYearEnd = new Date(new Date(currentEnd).getTime() - 365 * 24 * 3600 * 1000).toISOString();
    const twoYearsAgoStart = new Date(new Date(currentStart).getTime() - 730 * 24 * 3600 * 1000).toISOString();
    const twoYearsAgoEnd = new Date(new Date(currentEnd).getTime() - 730 * 24 * 3600 * 1000).toISOString();

    const leaseHistory: BoothLeaseRecord[] = [
      {
        id: `lease-${b}-curr`,
        boothId: `booth-${b}`,
        contractNumber: `CTR-1405-${100 + b}`,
        companyName: exh.company,
        brandName: `${brand} ${b}`,
        ceoName: `${exh.name} ${exh.family}`,
        managerPhone: exh.phone,
        startDate: currentStart,
        endDate: currentEnd,
        eventName: eventTitle,
        editionNumber: currentEdition,
        area: 24 + (b % 5) * 12,
        status: 'active',
        assignedAt: past3Days,
      },
      {
        id: `lease-${b}-prev1`,
        boothId: `booth-${b}`,
        contractNumber: `CTR-1404-${100 + b}`,
        companyName: past1.company,
        brandName: past1.brand,
        ceoName: past1.ceo,
        managerPhone: past1.phone,
        startDate: prevYearStart,
        endDate: prevYearEnd,
        eventName: eventTitle,
        editionNumber: currentEdition - 1,
        area: 24 + (b % 5) * 12,
        status: 'completed',
        assignedAt: prevYearStart,
      },
      {
        id: `lease-${b}-prev2`,
        boothId: `booth-${b}`,
        contractNumber: `CTR-1403-${100 + b}`,
        companyName: past2.company,
        brandName: past2.brand,
        ceoName: past2.ceo,
        managerPhone: past2.phone,
        startDate: twoYearsAgoStart,
        endDate: twoYearsAgoEnd,
        eventName: eventTitle,
        editionNumber: currentEdition - 2,
        area: 24 + (b % 5) * 12,
        status: 'completed',
        assignedAt: twoYearsAgoStart,
      },
    ];

    booths.push({
      id: `booth-${b}`,
      hallId: hall.id,
      eventId: hall.eventId,
      name: `غرفه ${b + 100}`,
      brandName: `${brand} ${b}`,
      area: 24 + (b % 5) * 12,
      ownerPhone: exh.phone,
      ownerCompany: exh.company,
      ownerCeoName: `${exh.name} ${exh.family}`,
      ownerEmail: `info@booth${b}.ir`,
      ownerTelephone: `041-3322110${b % 9}`,
      ownerAddress: `تبریز، شهرک صنعتی شماره ${b % 3 + 1}`,
      ownerNationalId: `140088990${b.toString().padStart(2, '0')}`,
      ownerEconomicCode: `4115588990${b.toString().padStart(2, '0')}`,
      status: hall.status === 'inactive' ? 'inactive' : (b === 30 ? 'inactive' : 'active'),
      rentalStartDate: currentStart,
      rentalEndDate: currentEnd,
      leaseHistory,
    });
  }

  // Workspaces
  const workspaces: Workspace[] = [
    {
      id: 'ws-1',
      ownerId: 'exh-1',
      provinceId: 'azarbaijan-sharghi',
      title: 'دفتر فروش تبریز و پیگیری‌های منطقه‌ای',
      description: 'فضای کاری داخلی برای هماهنگی جلسات حضوری و فروش تجهیزات',
      status: 'active',
      createdAt: past3Days,
    },
    {
      id: 'ws-2',
      ownerId: 'exh-1',
      provinceId: 'tehran',
      title: 'شعبه مرکزی تهران (پایتخت)',
      description: 'مدیریت مشتریان سازمانی و نمایندگی‌های مرکزی',
      status: 'active',
      createdAt: past3Days,
    },
    {
      id: 'ws-3',
      ownerId: 'exh-2',
      provinceId: 'isfahan',
      title: 'انبار و دفتر اصفهان',
      description: 'هماهنگی تحویل ماشین‌آلات و پیگیری لیدهای صنعتی اصفهان',
      status: 'active',
      createdAt: past3Days,
    },
  ];

  // Followup Settings
  const followupSettings: FollowupSettings[] = [
    {
      exhibitorId: 'exh-1',
      hotValue: 12,
      hotUnit: 'hour',
      warmValue: 24,
      warmUnit: 'hour',
      coldValue: 48,
      coldUnit: 'hour',
      hotHours: 12,
      warmHours: 24,
      coldHours: 48,
      isAlertEnabled: true,
    },
    {
      exhibitorId: 'exh-2',
      hotValue: 1,
      hotUnit: 'day',
      warmValue: 2,
      warmUnit: 'day',
      coldValue: 3,
      coldUnit: 'day',
      hotHours: 24,
      warmHours: 48,
      coldHours: 72,
      isAlertEnabled: false,
    },
  ];

  // SMS Panel Settings
  const smsPanelSettings: SmsPanelSettings[] = [
    {
      exhibitorId: 'exh-1',
      isWelcomeEnabled: true,
      isPanelConnected: true,
      panelProvider: 'کاوه نگار',
      apiKey: 'kaveh-key-sample-123456',
      senderLine: '10008899',
    },
    {
      exhibitorId: 'exh-2',
      isWelcomeEnabled: false,
      isPanelConnected: false,
    },
  ];

  // 140 Leads
  // exh-1 has 75 leads (50 quota, 25 soft locked!)
  // exh-2 has 35 leads
  // exh-3 has 20 leads
  // exh-4 has 10 leads
  // Total = 140 leads!
  const leads: Lead[] = [];
  const badges: BadgeType[] = ['hot', 'warm', 'cold'];
  const statuses: FollowupStatus[] = [
    'none',
    'followed_up',
    'in_dialogue',
    'meeting',
    'lost',
    'cancelled',
  ];

  let leadCounter = 1;

  // Generate for exh-1 (75 leads)
  for (let i = 1; i <= 75; i++) {
    const part = users.find(u => u.id === `part-${i}`) || users[5];
    const isLocked = i > 50; // soft locked for >50!
    const badge = badges[i % 3];
    const status = statuses[i % statuses.length];
    const rep = i % 2 === 0 ? representatives[0] : representatives[1];

    leads.push({
      id: `lead-${leadCounter++}`,
      participantUserId: part.id,
      ownerExhibitorId: 'exh-1',
      collectedByUserId: rep.userId,
      collectedByName: rep.name,
      boothId: 'booth-1',
      eventId: 'event-tabriz-industry',
      leadName: `${part.name} ${part.family || ''}`.trim(),
      leadPhone: part.phone,
      provinceId: part.provinceId,
      badge,
      badgeUpdatedAt: past3Days,
      followupStatus: status,
      followupStatusUpdatedAt: past3Days,
      notes: i === 1 ? 'مشتری بسیار راغب برای خرید خط تولید اتوماتیک ۳ فاز.' : `یادداشت لید شماره ${i}`,
      createdAt: new Date(now.getTime() - (75 - i) * 3600 * 1000).toISOString(),
      scanHistory: [
        {
          date: past3Days,
          eventOrWorkspaceTitle: 'نمایشگاه بین‌المللی صنعت تبریز',
          repName: rep.name,
        },
      ],
      isDuplicate: false,
      isLocked,
    });
  }

  // Generate for exh-2 (35 leads)
  for (let i = 1; i <= 35; i++) {
    const part = users.find(u => u.id === `part-${75 + i}`) || users[5];
    const badge = badges[i % 3];
    const status = statuses[i % statuses.length];
    const rep = representatives[3];

    leads.push({
      id: `lead-${leadCounter++}`,
      participantUserId: part.id,
      ownerExhibitorId: 'exh-2',
      collectedByUserId: rep.userId,
      collectedByName: rep.name,
      boothId: 'booth-2',
      eventId: 'event-tabriz-industry',
      leadName: `${part.name} ${part.family || ''}`.trim(),
      leadPhone: part.phone,
      provinceId: part.provinceId,
      badge,
      badgeUpdatedAt: past3Days,
      followupStatus: status,
      followupStatusUpdatedAt: past3Days,
      notes: `درخواست پیش‌فاکتور رسمی برای قطعات ریخته‌گری`,
      createdAt: new Date(now.getTime() - (35 - i) * 3600 * 1000).toISOString(),
      scanHistory: [
        {
          date: past3Days,
          eventOrWorkspaceTitle: 'نمایشگاه بین‌المللی صنعت تبریز',
          repName: rep.name,
        },
      ],
      isDuplicate: false,
      isLocked: false,
    });
  }

  // Generate for exh-3 (20 leads)
  for (let i = 1; i <= 20; i++) {
    const part = users.find(u => u.id === `part-${i}`) || users[5];
    leads.push({
      id: `lead-${leadCounter++}`,
      participantUserId: part.id,
      ownerExhibitorId: 'exh-3',
      collectedByUserId: 'exh-3',
      collectedByName: 'سارا احمدی (صاحب غرفه)',
      boothId: 'booth-3',
      eventId: 'event-tabriz-industry',
      leadName: `${part.name} ${part.family || ''}`.trim(),
      leadPhone: part.phone,
      provinceId: part.provinceId,
      badge: badges[i % 3],
      badgeUpdatedAt: past3Days,
      followupStatus: statuses[i % statuses.length],
      followupStatusUpdatedAt: past3Days,
      notes: 'علاقه‌مند به مشاوره پیاده‌سازی هوش مصنوعی',
      createdAt: past3Days,
      scanHistory: [
        {
          date: past3Days,
          eventOrWorkspaceTitle: 'نمایشگاه صنعت تبریز',
          repName: 'سارا احمدی',
        },
      ],
      isDuplicate: i === 1, // sample duplicate flag
      isLocked: false,
    });
  }

  // Generate for exh-4 (10 leads)
  for (let i = 1; i <= 10; i++) {
    const part = users.find(u => u.id === `part-${20 + i}`) || users[5];
    leads.push({
      id: `lead-${leadCounter++}`,
      participantUserId: part.id,
      ownerExhibitorId: 'exh-4',
      collectedByUserId: 'exh-4',
      collectedByName: 'بابک رضایی (صاحب غرفه)',
      boothId: 'booth-4',
      eventId: 'event-tabriz-industry',
      leadName: `${part.name} ${part.family || ''}`.trim(),
      leadPhone: part.phone,
      provinceId: part.provinceId,
      badge: 'hot',
      badgeUpdatedAt: past3Days,
      followupStatus: 'meeting',
      followupStatusUpdatedAt: past3Days,
      notes: 'قرار جلسه دوشنبه ساعت ۱۰ صبح در محل غرفه',
      createdAt: past3Days,
      scanHistory: [],
      isDuplicate: false,
      isLocked: false,
    });
  }

  leads.push(...createSeedExh2SpaceLeads(users));
  assignSeedExh2Collectors(leads);
  diversifySeedNotes(leads);

  // Purchases
  const purchases: PackagePurchase[] = [
    createSeedExh1Purchase(),
    {
      id: 'pur-1',
      exhibitorId: 'exh-2',
      packageId: 'pack-100',
      leadsCount: 450, // نمایشی: سقف سهمیه مهدی = ۵۰ رایگان + ۴۵۰ = ۵۰۰
      amount: 450000,
      status: 'success',
      date: past3Days,
      gateway: 'زرین‌پال',
      referenceCode: 'ZP-88492019',
    },
    {
      id: 'pur-2',
      exhibitorId: 'exh-3',
      packageId: 'pack-300',
      leadsCount: 300,
      amount: 1100000,
      status: 'success',
      date: new Date(now.getTime() - 2 * 24 * 3600 * 1000).toISOString(),
      gateway: 'زرین‌پال',
      referenceCode: 'ZP-99482011',
    },
    {
      id: 'pur-3',
      exhibitorId: 'exh-4',
      packageId: 'pack-100',
      leadsCount: 100,
      amount: 450000,
      status: 'failed',
      date: new Date(now.getTime() - 1 * 24 * 3600 * 1000).toISOString(),
      gateway: 'زرین‌پال',
      referenceCode: 'ZP-FAILED-10',
    },
  ];

  // 50 Physical Cards
  const physicalCards: PhysicalCard[] = [];
  for (let c = 1; c <= 50; c++) {
    const isReg = c <= 30;
    physicalCards.push({
      id: `card-${c}`,
      qrCode: `CARD-QR-${c.toString().padStart(4, '0')}`,
      isRegistered: isReg,
      registeredUserId: isReg ? `part-${c}` : undefined,
    });
  }

  // Event Attendees (Feature 016)
  const eventAttendees: EventAttendee[] = [
    {
      id: 'att-1',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-1',
      participantName: 'محمد احمدی',
      participantPhone: '0990000001',
      qrCode: 'CARD-QR-0001',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past3Days,
      source: 'onsite_scan',
    },
    {
      id: 'att-2',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-2',
      participantName: 'رضا حسینی',
      participantPhone: '0990000002',
      qrCode: 'CARD-QR-0002',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past3Days,
      source: 'exhibitor_scan',
    },
    {
      id: 'att-3',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-3',
      participantName: 'حسین رضایی',
      participantPhone: '0990000003',
      qrCode: 'CARD-QR-0003',
      currentHallId: 'hall-2',
      currentHallName: 'سالن پروین اعتصامی',
      entryTime: past30Hours,
      source: 'onsite_register',
    },
    {
      id: 'att-4',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-4',
      participantName: 'امیر کریمی',
      participantPhone: '0990000004',
      qrCode: 'CARD-QR-0004',
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: past30Hours,
      source: 'onsite_scan',
    },
    {
      id: 'att-5',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-5',
      participantName: 'مهدی موسوی',
      participantPhone: '0990000005',
      qrCode: 'CARD-QR-0005',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past30Hours,
      source: 'exhibitor_scan',
    },
    {
      id: 'att-6',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-6',
      participantName: 'علیرضا جعفری',
      participantPhone: '0990000006',
      qrCode: 'CARD-QR-0006',
      currentHallId: 'hall-3',
      currentHallName: 'سالن شهریار',
      entryTime: past4Hours,
      source: 'onsite_scan',
    },
    {
      id: 'att-7',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-7',
      participantName: 'سعید صادقی',
      participantPhone: '0990000007',
      qrCode: 'CARD-QR-0007',
      currentHallId: 'hall-2',
      currentHallName: 'سالن پروین اعتصامی',
      entryTime: past4Hours,
      source: 'onsite_register',
    },
    {
      id: 'att-8',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-8',
      participantName: 'احسان حیدری',
      participantPhone: '0990000008',
      qrCode: 'CARD-QR-0008',
      currentHallId: 'hall-3',
      currentHallName: 'سالن شهریار',
      entryTime: past4Hours,
      source: 'exhibitor_scan',
    },
    {
      id: 'att-9',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-9',
      participantName: 'میلاد مرادی',
      participantPhone: '0990000009',
      qrCode: 'CARD-QR-0009',
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: past4Hours,
      source: 'onsite_scan',
    },
    {
      id: 'att-10',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-21',
      participantName: 'محمد احمدی',
      participantPhone: '0990000021',
      qrCode: 'CARD-QR-0021',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past3Days,
      source: 'onsite_scan',
    },
    {
      id: 'att-11',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-22',
      participantName: 'رضا حسینی',
      participantPhone: '0990000022',
      qrCode: 'CARD-QR-0022',
      currentHallId: 'hall-2',
      currentHallName: 'سالن پروین اعتصامی',
      entryTime: past30Hours,
      source: 'onsite_register',
    },
    {
      id: 'att-12',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-12',
      participantName: 'زهرا کاظمی',
      participantPhone: '0990000012',
      qrCode: 'CARD-QR-0012',
      currentHallId: 'hall-3',
      currentHallName: 'سالن شهریار',
      entryTime: past30Hours,
      source: 'exhibitor_scan',
    },
    {
      id: 'att-13',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-13',
      participantName: 'مریم رحیمی',
      participantPhone: '0990000013',
      qrCode: 'CARD-QR-0013',
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: past4Hours,
      source: 'onsite_scan',
    },
    {
      id: 'att-14',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-14',
      participantName: 'نرگس قاسمی',
      participantPhone: '0990000014',
      qrCode: 'CARD-QR-0014',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past4Hours,
      source: 'onsite_register',
    },
    {
      id: 'att-15',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-16',
      participantName: 'سپیده باقری',
      participantPhone: '0990000016',
      qrCode: 'CARD-QR-0016',
      currentHallId: 'hall-2',
      currentHallName: 'سالن پروین اعتصامی',
      entryTime: past4Hours,
      source: 'onsite_scan',
    },
    {
      id: 'att-16',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-17',
      participantName: 'نیلوفر نوروزی',
      participantPhone: '0990000017',
      qrCode: 'CARD-QR-0017',
      currentHallId: 'hall-3',
      currentHallName: 'سالن شهریار',
      entryTime: past30Hours,
      source: 'exhibitor_scan',
    },
    {
      id: 'att-17',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-23',
      participantName: 'حسین رضایی',
      participantPhone: '0990000023',
      qrCode: 'CARD-QR-0023',
      currentHallId: undefined,
      currentHallName: undefined,
      entryTime: past4Hours,
      source: 'onsite_register',
    },
    {
      id: 'att-18',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      participantUserId: 'part-24',
      participantName: 'امیر کریمی',
      participantPhone: '0990000024',
      qrCode: 'CARD-QR-0024',
      currentHallId: 'hall-1',
      currentHallName: 'سالن امیرکبیر',
      entryTime: past4Hours,
      source: 'onsite_scan',
    },
  ];

  // SMS Logs (Feature 012 & 015)
  const smsLogs: SmsLog[] = [
    {
      id: 'sms-log-1',
      phone: '09121000001',
      text: 'کد ورود شما به روالید: 12345',
      sender: 'سیستم روالید',
      date: past3Days,
      type: 'otp',
      status: 'delivered',
    },
    {
      id: 'sms-log-2',
      phone: '09901000001',
      text: 'از حضور شما در غرفه شرکت نوآوران ارتباطات رایان سپاسگزاریم.',
      sender: '10008899',
      date: past3Days,
      type: 'welcome',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      exhibitorId: 'exh-2',
      exhibitorName: 'شرکت نوآوران ارتباطات رایان',
      status: 'delivered',
    },
    {
      id: 'sms-log-3',
      phone: '09121000003',
      text: 'بازدیدکننده گرامی، غرفه گروه صنعتی سهند در سالن امیرکبیر (کد B-102) مقدم شما را گرامی می‌دارد.',
      sender: 'سامانه پیامک روالید',
      date: past30Hours,
      type: 'invite',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      exhibitorId: 'exh-2',
      exhibitorName: 'گروه صنعتی سهند',
      status: 'delivered',
    },
    {
      id: 'sms-log-3-fail',
      phone: '09121000004',
      text: 'بازدیدکننده گرامی، غرفه صنایع ماشین‌سازی تبریز در سالن امیرکبیر (کد B-101) مقدم شما را گرامی می‌دارد.',
      sender: 'سامانه پیامک روالید',
      date: past4Hours,
      type: 'invite',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      exhibitorId: 'exh-1',
      exhibitorName: 'صنایع ماشین‌سازی تبریز',
      status: 'failed',
    },
    {
      id: 'sms-log-4',
      phone: '09350000001',
      text: 'مدیر محترم صنایع فولاد تبریز، سیستم ثبت لید روالید برای غرفه شما فعال است. هم‌اکنون وارد شوید و لیدهای نمایشگاه را بدون محدودیت ذخیره کنید.',
      sender: 'مدیریت روالید',
      date: past30Hours,
      type: 'reminder',
      eventId: 'event-tabriz-industry',
      eventName: 'بیست و هشتمین نمایشگاه بین‌المللی صنعت و ماشین‌آلات تبریز',
      status: 'delivered',
    },
    {
      id: 'sms-log-5',
      phone: '09129990001',
      text: 'لینک بازیابی رمز عبور شما در روالید: https://rowalead.ir/reset?token=sample123',
      sender: 'سیستم روالید',
      date: past4Hours,
      type: 'reset_password',
      status: 'delivered',
    },
    {
      id: 'sms-log-6',
      phone: '09140001122',
      text: 'کاتالوگ محصولات جدید ریخته‌گری سهند به پیوست تقدیم می‌گردد.',
      sender: 'پنل اختصاصی غرفه',
      date: past4Hours,
      type: 'manual',
      exhibitorId: 'exh-2',
      exhibitorName: 'گروه صنعتی سهند',
      status: 'delivered',
    },
    {
      id: 'sms-log-7',
      phone: '09120007788',
      text: 'کد ورود شما به روالید: 98765',
      sender: 'سیستم روالید',
      date: past4Hours,
      type: 'otp',
      status: 'failed',
    },
  ];

  return {
    provinces: PROVINCES,
    users,
    events,
    halls,
    booths,
    workspaces,
    representatives,
    leads,
    followupSettings,
    packages: PRO_PACKAGES,
    purchases,
    smsPanelSettings,
    smsTemplates: DEFAULT_SMS_TEMPLATES,
    smsLogs,
    eventAttendees,
    physicalCards,
    loginAttempts: {},
    offlineQueue: [],
    eventInviteConfigs: {
      'event-tabriz-industry': {
        eventId: 'event-tabriz-industry',
        isGlobalActive: true,
      },
    },
  };
}

/**
 * Gets the current mock database from localStorage or initializes from seed.
 */
export function getDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDatabase;
      if (!parsed.eventAttendees) {
        parsed.eventAttendees = [];
      }
      let changed = false;

      // Ensure rich attendees mock data is populated if storage had empty/minimal test data
      if (parsed.eventAttendees.length < 15) {
        const initialSeed = createInitialSeed();
        const existingUserIds = new Set(parsed.eventAttendees.map((a) => a.participantUserId));
        initialSeed.eventAttendees.forEach((seedAtt) => {
          if (!existingUserIds.has(seedAtt.participantUserId)) {
            parsed.eventAttendees.push(seedAtt);
            existingUserIds.add(seedAtt.participantUserId);
          }
        });
        changed = true;
      }
      // نقش مالی (اسپک ۰۱۷): یک کاربر مالی نمونه برای دیتابیس‌های قدیمی
      if (parsed.users && !parsed.users.some((u) => u.roles.includes('finance'))) {
        parsed.users.push(createSeedFinanceUser());
        changed = true;
      }
      // حساب نمونه exh-1 پرو است (دیتابیس‌های کش‌شده)
      if (parsed.purchases && !parsed.purchases.some((p) => p.id === 'pur-exh-1')) {
        parsed.purchases.push(createSeedExh1Purchase());
        changed = true;
      }
      // لید نمونه غرفه ۱۱۷ و فضای کاری اصفهان (دیتابیس‌های کش‌شده)
      if (parsed.leads && !parsed.leads.some((l) => l.id === 'lead-ws3-1')) {
        parsed.leads.push(...createSeedExh2SpaceLeads(parsed.users));
        changed = true;
      }
      if (parsed.leads && assignSeedExh2Collectors(parsed.leads)) changed = true;
      if (parsed.leads && diversifySeedNotes(parsed.leads)) changed = true;
      // سقف سهمیه مهدی (exh-2) در دیتابیس‌های کش‌شده
      const exh2Purchase = parsed.purchases?.find((p) => p.id === 'pur-1' && p.leadsCount === 100);
      if (exh2Purchase) {
        exh2Purchase.leadsCount = 450;
        changed = true;
      }
      // اطمینان از فعال‌بودن دوره آزمایشی ۳ روزه برای غرفه‌دار نمونه تست (exh-4) در دیتابیس‌های کش‌شده
      const trialExhibitor = parsed.users?.find((u) => u.id === 'exh-4');
      if (trialExhibitor) {
        const elapsedMs = Date.now() - new Date(trialExhibitor.createdAt).getTime();
        if (elapsedMs >= 2 * 24 * 60 * 60 * 1000) {
          trialExhibitor.createdAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
          changed = true;
        }
      }
      parsed.users?.forEach((u) => {
        if (u.family?.includes('(غیرفعال')) {
          u.family = u.family.replace(/\s*\([^)]*غیرفعال[^)]*\)/g, '').trim();
          changed = true;
        }
      });
      parsed.representatives?.forEach((r) => {
        if (r.name?.includes('(غیرفعال')) {
          r.name = r.name.replace(/\s*\([^)]*غیرفعال[^)]*\)/g, '').trim();
          changed = true;
        }
      });
      parsed.halls?.forEach((h) => {
        if (h.name?.includes('(غیرفعال')) {
          h.name = h.name.replace(/\s*\([^)]*غیرفعال[^)]*\)/g, '').trim();
          changed = true;
        }
      });
      // Ensure booths without template cannot have enabled status
      if (parsed.eventInviteConfigs) {
        for (const config of Object.values(parsed.eventInviteConfigs)) {
          if (config.boothRules) {
            for (const rule of Object.values(config.boothRules)) {
              if (!rule.templateId || rule.templateId.trim() === '') {
                if (rule.enabled) {
                  rule.enabled = false;
                  changed = true;
                }
              }
            }
          }
        }
      }
      if (changed) {
        saveDb(parsed);
      }
      return parsed;
    }
  } catch {
    // Fallback if localStorage unavailable
  }
  const initial = createInitialSeed();
  saveDb(initial);
  return initial;
}

/**
 * Persists the mock database into localStorage.
 */
export function saveDb(db: MockDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to save mock database', err);
  }
}

/**
 * Resets database back to fresh initial seed.
 */
export function resetDb(): MockDatabase {
  const seed = createInitialSeed();
  saveDb(seed);
  return seed;
}
