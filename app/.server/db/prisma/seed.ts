import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // eslint-disable-next-line no-console
  console.log('🌱 Starting database seeding...');

  // Visitor 데이터 생성
  const visitor = await prisma.visitor.create({
    data: {
      name: 'John Doe',

      // 접속 정보
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ipAddress: '192.168.1.100',

      // 지리적 정보
      country: 'KR',
      region: 'Seoul',
      city: 'Gangnam-gu',
      timezone: 'Asia/Seoul',

      // 디바이스/브라우저 정보
      deviceType: 'desktop',
      browserName: 'Chrome',
      browserVersion: '120.0.0.0',
      osName: 'macOS',
      osVersion: '10.15.7',

      // 접속 패턴
      referrer: 'https://google.com/search?q=boutlet',
      landingPage: '/home',
      landingSearch: 'boutlet',
      currentPage: '/home',
      currentSearch: null,
      visitCount: 1,
      pageViews: 1,

      // 시간 추적 (현재 시간으로 설정)
      firstVisitAt: new Date(),
      lastVisitAt: new Date(),
      lastActivityAt: new Date(),

      // 사용자 환경
      acceptLanguage: 'ko-KR,ko;q=0.9,en;q=0.8',
      screenResolution: '1920x1080',

      // 관리 필드
      isActive: true,

      // 추가 메타데이터
      metadata: {
        experimentGroup: 'control',
        source: 'seed',
        tags: ['first-time-visitor', 'desktop-user'],
      },
    },
  });

  // 모바일 방문자 데이터 생성
  const mobileVisitor = await prisma.visitor.create({
    data: {
      name: 'Jane Smith',
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      ipAddress: '10.0.0.1',
      country: 'US',
      region: 'California',
      city: 'San Francisco',
      timezone: 'America/Los_Angeles',
      deviceType: 'mobile',
      browserName: 'Safari',
      browserVersion: '17.0',
      osName: 'iOS',
      osVersion: '17.0',
      referrer: 'https://twitter.com',
      landingPage: '/products',
      currentPage: '/products/collections',
      visitCount: 3,
      pageViews: 8,
      acceptLanguage: 'en-US,en;q=0.9',
      screenResolution: '390x844',
      metadata: {
        experimentGroup: 'test',
        source: 'social',
        tags: ['returning-visitor', 'mobile-user'],
      },
    },
  });

  // 태블릿 방문자 데이터 생성
  const tabletVisitor = await prisma.visitor.create({
    data: {
      name: 'Mike Johnson',
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
      ipAddress: '172.16.0.5',
      country: 'JP',
      region: 'Tokyo',
      city: 'Shibuya',
      timezone: 'Asia/Tokyo',
      deviceType: 'tablet',
      browserName: 'Safari',
      browserVersion: '16.6',
      osName: 'iPadOS',
      osVersion: '16.6',
      referrer: null,
      landingPage: '/about',
      currentPage: '/about',
      visitCount: 1,
      pageViews: 2,
      acceptLanguage: 'ja-JP,ja;q=0.9,en;q=0.8',
      screenResolution: '1024x768',
      metadata: {
        experimentGroup: 'control',
        source: 'direct',
        tags: ['first-time-visitor', 'tablet-user'],
      },
    },
  });

  // eslint-disable-next-line no-console
  console.log('✅ Visitor created:', {
    id: visitor.id,
    name: visitor.name,
    deviceType: visitor.deviceType,
    country: visitor.country,
    acceptLanguage: visitor.acceptLanguage,
  });

  // eslint-disable-next-line no-console
  console.log('✅ Mobile Visitor created:', {
    id: mobileVisitor.id,
    name: mobileVisitor.name,
    deviceType: mobileVisitor.deviceType,
    country: mobileVisitor.country,
  });

  // eslint-disable-next-line no-console
  console.log('✅ Tablet Visitor created:', {
    id: tabletVisitor.id,
    name: tabletVisitor.name,
    deviceType: tabletVisitor.deviceType,
    country: tabletVisitor.country,
  });

  // eslint-disable-next-line no-console
  console.log('🎉 Database seeding completed!');
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
