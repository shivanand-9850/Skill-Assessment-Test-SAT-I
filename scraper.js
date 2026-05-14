const { chromium } = require('playwright');

const CITY = 'Pune';

const CHECK_IN = '2026-09-10';
const CHECK_OUT = '2026-09-15';

const CONFIG = {
    adults: 2,
    rooms: 1,
    children: 1,
    infantAge: 1
};

async function launchBrowser() {

    const browser = await chromium.launch({
        headless: false,
        slowMo: 500
    });

    const context = await browser.newContext({
        locale: 'en-IN',
        timezoneId: 'Asia/Kolkata',
        userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36'
    });

    return { browser, context };
}

async function getHighestRatedHotel(page) {

    const bookingUrl =
        `https://www.booking.com/searchresults.html?` +
        `ss=${CITY}` +
        `&checkin=${CHECK_IN}` +
        `&checkout=${CHECK_OUT}` +
        `&group_adults=${CONFIG.adults}` +
        `&no_rooms=${CONFIG.rooms}` +
        `&group_children=${CONFIG.children}` +
        `&age=${CONFIG.infantAge}` +
        `&selected_currency=INR`;

    console.log('\nOpening Booking.com...');

    await page.goto(bookingUrl, {
        waitUntil: 'networkidle',
        timeout: 120000
    });

    await page.waitForTimeout(10000);

    // Close popup
    try {
        await page.locator('[aria-label="Dismiss sign-in info."]').click();
    } catch (e) {}

    // Apply 5-star filter
    try {
        await page.locator('text=5 stars').first().click();
        await page.waitForTimeout(5000);
    } catch (e) {}

    // Screenshot
    await page.screenshot({
        path: 'highest-rated-hotel.png',
        fullPage: true
    });

    const hotelCards =
        await page.locator('[data-testid="property-card"]').all();

    let bestHotel = null;
    let bestRating = 0;

    for (const hotel of hotelCards.slice(0, 10)) {

        try {

            const name =
                await hotel
                    .locator('[data-testid="title"]')
                    .innerText();

            const scoreText =
                await hotel
                    .locator('[data-testid="review-score"] div')
                    .first()
                    .innerText();

            const rating =
                parseFloat(scoreText);

            if (rating > bestRating) {

                bestRating = rating;
                bestHotel = name;
            }

        } catch (e) {}
    }

    console.log('\nHighest Rated Hotel Found');
    console.log('Hotel:', bestHotel);
    console.log('Rating:', bestRating);

    return bestHotel;
}

async function getBookingPrice(page, hotelName) {

    console.log('\nSearching hotel on Booking.com...');

    const url =
        `https://www.booking.com/searchresults.html?` +
        `ss=${encodeURIComponent(hotelName)}` +
        `&checkin=${CHECK_IN}` +
        `&checkout=${CHECK_OUT}` +
        `&group_adults=${CONFIG.adults}` +
        `&no_rooms=${CONFIG.rooms}` +
        `&group_children=${CONFIG.children}` +
        `&age=${CONFIG.infantAge}` +
        `&selected_currency=INR`;

    await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 120000
    });

    await page.waitForTimeout(10000);

    // Screenshot
    await page.screenshot({
        path: 'booking-page.png',
        fullPage: true
    });

    const bodyText =
        await page.locator('body').innerText();

    const matches =
        bodyText.match(/INR[\s,]*[\d,]+|₹[\s,]*[\d,]+/g);

    if (!matches || matches.length === 0) {

        throw new Error('Booking price not found');
    }

    console.log('\nBooking Prices Found:');
    console.log(matches);

    const numericPrices = matches.map(text => {

        return parseInt(
            text.replace(/[^\d]/g, '')
        );
    });

    const lowestPrice =
        Math.min(...numericPrices);

    return {
        website: 'Booking.com',
        hotel: hotelName,
        price: lowestPrice,
        currency: 'INR'
    };
}



async function comparePrices(prices) {

    return prices.reduce((lowest, current) => {

        return current.price < lowest.price
            ? current
            : lowest;
    });
}

async function run() {

    const { browser, context } =
        await launchBrowser();

    const page = await context.newPage();

    try {

        // STEP 1
        const hotelName =
            await getHighestRatedHotel(page);

        // STEP 2
        const prices = [];

        // Booking
        try {

            const bookingPrice =
                await getBookingPrice(page, hotelName);

            prices.push(bookingPrice);

        } catch (e) {

            console.log('\nBooking Error:', e.message);
        }

    
        // STEP 3
        console.log('\nCollected Prices');
        console.table(prices);

        // STEP 4
        if (prices.length > 0) {

            const cheapest =
                await comparePrices(prices);

            console.log('\nCheapest Platform');
            console.log(cheapest);

        } else {

            console.log('\nNo prices found.');
        }

    } catch (error) {

        console.log('\nFatal Error:', error);

    } finally {

        await browser.close();
    }
}

run();