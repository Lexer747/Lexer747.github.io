// Target all carousels on the page
const carousels = document.querySelectorAll('.screenshots-carousel');

carousels.forEach((carousel) => {
    let scrollInterval;
    let hovering = false;
    let dragging = false;
    const seed = Math.random() * 1.8;

    const scrollbar = document.createElement('div');
    scrollbar.className = 'screenshots-scrollbar';
    scrollbar.ariaHidden = 'true';
    const thumb = document.createElement('div');
    thumb.className = 'screenshots-thumb';
    scrollbar.append(thumb);
    carousel.after(scrollbar);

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

    // The scrollbar covers one copy of the images, so its handle goes back to the start on each loop
    function updateThumb() {
        const width = copyWidth();
        if (width === 0) {
            return;
        }
        thumb.style.width = `${Math.min(carousel.clientWidth / width, 1) * 100}%`;
        const progress = (carousel.scrollLeft % width) / width;
        const x = progress * (scrollbar.clientWidth - thumb.offsetWidth);
        thumb.style.transform = `translateX(${x}px)`;
    }

    // Calls onStart when a mouse presses the element, and the function it returns on every move until release
    function onMouseDrag(element, onStart) {
        let onMove = null;
        element.addEventListener('pointerdown', (event) => {
            if (event.pointerType !== 'mouse' || event.button !== 0) {
                return;
            }
            dragging = true;
            stopScroll();
            element.setPointerCapture(event.pointerId);
            element.classList.add('dragging');
            onMove = onStart(event);
        });
        element.addEventListener('pointermove', (event) => onMove?.(event));
        element.addEventListener('lostpointercapture', () => {
            onMove = null;
            dragging = false;
            element.classList.remove('dragging');
            if (!hovering) {
                startScroll();
            }
        });
        // Stop the browser from picking up an image or selected text instead
        element.addEventListener('dragstart', (event) => event.preventDefault());
    }

    // Initialize the scrolling for this specific carousel
    startScroll();
    carousel.addEventListener('scroll', updateThumb);
    new ResizeObserver(updateThumb).observe(carousel);

    // Bind individual hover listeners to pause/play independently, the parent also holds the scrollbar
    carousel.parentElement.addEventListener('mouseenter', () => {
        hovering = true;
        stopScroll();
    });
    carousel.parentElement.addEventListener('mouseleave', () => {
        hovering = false;
        if (!dragging) {
            startScroll();
        }
    });

    // Touch screens can already swipe the carousel, a mouse needs this to drag it
    onMouseDrag(carousel, (start) => {
        const startLeft = carousel.scrollLeft;
        return (event) => {
            const width = copyWidth();
            const next = startLeft + start.clientX - event.clientX;
            // Loop round instead of stopping at either end
            carousel.scrollLeft = width > 0 ? ((next % width) + width) % width : next;
        };
    });

    onMouseDrag(scrollbar, (start) => {
        const thumbBox = thumb.getBoundingClientRect();
        const onThumb = start.target === thumb;
        // Pressing beside the handle moves its middle to the mouse
        const grabbedAt = onThumb ? start.clientX - thumbBox.left : thumbBox.width / 2;
        const move = (event) => {
            const range = scrollbar.clientWidth - thumb.offsetWidth;
            const x = event.clientX - grabbedAt - scrollbar.getBoundingClientRect().left;
            const progress = Math.min(Math.max(x / range, 0), 1);
            // Stop just short of a full copy, where the handle would loop back to the start
            carousel.scrollLeft = progress * (copyWidth() - 1);
        };
        if (!onThumb) {
            move(start);
        }
        return move;
    });
});
