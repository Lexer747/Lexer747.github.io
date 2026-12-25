// Target all carousels on the page
const carousels = document.querySelectorAll('.image-carousel');

carousels.forEach((carousel) => {
    let scrollInterval;
    let hovering = false;
    let drag = null;
    const seed = Math.random() * 1.8;

    // Every image is in the carousel twice, so moving by the width of one copy looks identical
    function copyWidth() {
        const items = carousel.children;
        return items.length < 2 ? 0 : items[items.length / 2].offsetLeft - items[0].offsetLeft;
    }

    function startScroll() {
        clearInterval(scrollInterval);
        scrollInterval = setInterval(() => {
            const width = copyWidth();
            if (carousel.scrollLeft >= width) {
                carousel.scrollLeft -= width;
            } else {
                carousel.scrollLeft += 0.8 + seed;
            }
        }, 28); // Speed control (lower = faster)
    }

    function stopScroll() {
        clearInterval(scrollInterval);
    }

    // Initialize the scrolling for this specific carousel
    startScroll();

    // Bind individual hover listeners to pause/play independently
    carousel.addEventListener('mouseenter', () => {
        hovering = true;
        stopScroll();
    });
    carousel.addEventListener('mouseleave', () => {
        hovering = false;
        if (!drag) {
            startScroll();
        }
    });

    // Touch screens can already swipe the carousel, a mouse needs this to drag it
    carousel.addEventListener('pointerdown', (event) => {
        // The target is the carousel itself when the scrollbar is pressed, which the browser handles
        if (event.pointerType !== 'mouse' || event.button !== 0 || event.target === carousel) {
            return;
        }
        drag = { x: event.clientX, scrollLeft: carousel.scrollLeft };
        carousel.setPointerCapture(event.pointerId);
        carousel.classList.add('dragging');
        stopScroll();
    });
    carousel.addEventListener('pointermove', (event) => {
        if (!drag) {
            return;
        }
        const width = copyWidth();
        let next = drag.scrollLeft + drag.x - event.clientX;
        // Loop round instead of stopping at either end
        if (width > 0) {
            next = ((next % width) + width) % width;
        }
        carousel.scrollLeft = next;
    });
    carousel.addEventListener('lostpointercapture', () => {
        drag = null;
        carousel.classList.remove('dragging');
        if (!hovering) {
            startScroll();
        }
    });
    // Stop the browser from picking up the image instead of dragging the carousel
    carousel.addEventListener('dragstart', (event) => event.preventDefault());
});
