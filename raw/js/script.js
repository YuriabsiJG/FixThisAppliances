const apiBase = 'http://localhost:3000/api';

// --- UTILITY FUNCTIONS ---
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// --- MEME GALLERY & MODAL ---
function renderMemes(memes) {
    const gallery = document.querySelector('.memes-gallery');
    if (!gallery) return;
    gallery.innerHTML = memes
        .filter(meme => meme.image_path) // Ensure we only render memes that have an image path
        .map(meme => {
            const title = escapeHtml(meme.title || 'Meme');
            const src = `http://localhost:3000${meme.image_path}`;
            return `<div class="meme-item"><img src="${src}" alt="${title}" loading="lazy"></div>`;
        }).join('');
}

function setupImageModal() {
    const modal = document.createElement('div');
    modal.className = 'image-modal';
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.85); display: none; align-items: center;
        justify-content: center; z-index: 10000; cursor: pointer; transition: opacity 0.3s ease;
    `;
    modal.innerHTML = `
        <div class="modal-content" style="position: relative; max-width: 90%; max-height: 90%;">
            <span class="close-modal" style="position: absolute; top: -15px; right: -15px; color: white; font-size: 40px; cursor: pointer; background: none; border: none; line-height: 0.5;">&times;</span>
            <img src="" alt="" style="width: 100%; height: auto; max-height: 85vh; object-fit: contain;">
        </div>
    `;
    document.body.appendChild(modal);

    const modalImg = modal.querySelector('img');
    const closeBtn = modal.querySelector('.close-modal');

    const closeModal = () => {
        modal.style.opacity = '0';
        setTimeout(() => { modal.style.display = 'none'; }, 300);
        document.removeEventListener('keydown', escHandler);
    };

    const escHandler = (e) => {
        if (e.key === 'Escape') closeModal();
    };

    modal.addEventListener('click', closeModal);
    closeBtn.addEventListener('click', closeModal);
    modal.querySelector('.modal-content').addEventListener('click', e => e.stopPropagation());

    return {
        open: (imgElement) => {
            modalImg.src = imgElement.src;
            modalImg.alt = imgElement.alt;
            modal.style.display = 'flex';
            setTimeout(() => { modal.style.opacity = '1'; }, 10);
            document.addEventListener('keydown', escHandler);
        }
    };
}

function bindImageModalEvents() {
    const gallery = document.querySelector('.memes-gallery');
    if (!gallery || !window.imageModal) return;

    gallery.addEventListener('click', function(e) {
        if (e.target.tagName === 'IMG') {
            window.imageModal.open(e.target);
        }
    });
}

async function loadMemesFromApi(limit = 6) {
    try {
        const res = await fetch(`${apiBase}/memes`);
        if (!res.ok) throw new Error(`Failed to load memes: ${res.status}`);
        const memes = await res.json();
        renderMemes(memes.slice(0, limit));
        bindImageModalEvents(); // Bind events after images are rendered
    } catch (err) {
        console.error(err);
        // leave static images as fallback
    }
}

// --- BLOG POSTS ---
function renderBlogs(blogs) {
    const container = document.querySelector('.blog-posts-container');
    if (!container) return;

    if (blogs.length === 0) {
        container.innerHTML = '<p>No blog posts yet. Stay tuned!</p>';
        return;
    }

    container.innerHTML = blogs.map(blog => {
        const title = escapeHtml(blog.title);
        const excerpt = escapeHtml(blog.content.substring(0, 120) + '...'); // Shorter snippet for cards
        const category = escapeHtml(blog.category || 'Uncategorized');
        const date = new Date(blog.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        const imageSrc = blog.image_path ? `http://localhost:3000${blog.image_path}` : 'https://via.placeholder.com/400x250/cccccc/969696?text=No+Image';
        const postUrl = `/blogs/${blog.id}`;

        return `
            <div class="blog-card">
                <a href="${postUrl}" class="blog-card-image-link">
                    <img src="${imageSrc}" alt="${title}" class="blog-card-image" loading="lazy">
                </a>
                <div class="blog-card-content">
                    <div class="blog-card-header">
                        <span class="blog-card-category">${category}</span>
                    </div>
                    <h3 class="blog-card-title">
                        <a href="${postUrl}">${title}</a>
                    </h3>
                    <p class="blog-card-excerpt">${excerpt}</p>
                    <div class="blog-card-footer">
                        <span class="blog-card-date">${date}</span>
                        <a href="${postUrl}" class="blog-card-read-more">Read More &rarr;</a>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function loadBlogsFromApi() {
    const container = document.querySelector('.blog-posts-container');
    if (!container) return; // Only run on pages with the blog container

    try {
        const res = await fetch(`${apiBase}/blogs`);
        if (!res.ok) throw new Error(`Failed to load blogs: ${res.status}`);
        const blogs = await res.json();
        renderBlogs(blogs);
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p>Could not load blog posts. Please try again later.</p>';
    }
}

async function loadSingleBlogPost() {
    const postContainer = document.querySelector('.single-blog-post-content');
    if (!postContainer) return;

    const pathMatch = window.location.pathname.match(/\/blogs\/(\d+)/);
    let blogId = pathMatch ? pathMatch[1] : null;
    if (!blogId) {
        const urlParams = new URLSearchParams(window.location.search);
        blogId = urlParams.get('id');
    }

    if (!blogId) {
        postContainer.innerHTML = '<h2>Blog post not found.</h2><p>Please select a post from our <a href="/blogs">blog page</a>.</p>';
        return;
    }

    try {
        const res = await fetch(`${apiBase}/blogs/${blogId}`);
        if (!res.ok) {
            if (res.status === 404) throw new Error('Blog post not found.');
            throw new Error(`Failed to load blog post: ${res.status}`);
        }
        const blog = await res.json();
        
        document.title = `${escapeHtml(blog.title)} - FixThisAppliances`;
        const title = escapeHtml(blog.title);
        const content = escapeHtml(blog.content).replace(/\n/g, '<br>'); // Preserve line breaks
        const category = escapeHtml(blog.category || 'Uncategorized');
        const date = new Date(blog.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        const author = escapeHtml(blog.author || 'FixThisAppliances Team');
        const image = blog.image_path ? `<img src="http://localhost:3000${blog.image_path}" alt="${title}" class="blog-post-image-full">` : '';
        const heroEl = document.querySelector('.blog-post-hero');
        if (heroEl) {
            heroEl.innerHTML = image;
        }

        postContainer.innerHTML = `
            <h1 class="blog-post-title-full">${title}</h1>
            <p class="blog-post-meta-full">
                <span>By ${author}</span> | <span>Category: ${category}</span> | <span>Posted on ${date}</span>
            </p>
            <div class="blog-post-body">${content}</div>
        `;

    } catch (err) {
        console.error(err);
        postContainer.innerHTML = `<h2>Error</h2><p>${escapeHtml(err.message)}</p>`;
    }
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', function() {

    // --- Blog Post Page: Back Button Logic ---
    const backButton = document.getElementById('backBtn');

    /**
     * Navigates back to the blog list. If the user came from the blog list on the same site,
     * it uses history.back() for a smoother experience. Otherwise, it navigates
     * directly to the /blogs page as a fallback.
     */
    function goBackOrToList() {
        try {
            // Check if referrer exists, is from the same origin, and is a blog page
            if (document.referrer && new URL(document.referrer).origin === window.location.origin && new URL(document.referrer).pathname.startsWith('/blogs')) {
                history.back();
            } else {
                window.location.href = '/blogs';
            }
        } catch (e) {
            console.error("Error navigating back:", e);
            window.location.href = '/blogs'; // Fallback
        }
    }

    if (backButton) {
        backButton.addEventListener('click', goBackOrToList);
    }

    // Mobile Menu Toggle
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const sideNav = document.querySelector('.side-nav');
    const overlay = document.querySelector('.overlay');

    function toggleMenu() {
        if (!sideNav || !overlay) return;
        mobileMenuToggle.classList.toggle('active');
        sideNav.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.style.overflow = sideNav.classList.contains('active') ? 'hidden' : '';
    }

    if (mobileMenuToggle) mobileMenuToggle.addEventListener('click', toggleMenu);
    if (overlay) overlay.addEventListener('click', toggleMenu);

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && sideNav && sideNav.classList.contains('active')) {
            toggleMenu();
        }
    });

    const sideNavLinks = document.querySelectorAll('.side-nav-link');
    sideNavLinks.forEach(link => {
        link.addEventListener('click', toggleMenu);
    });

    // Testimonial Carousel
    const testimonials = [
        {
            text: "Testimonials provide a sense of what it's like to work with you or use your products. Change the text and add your own.",
            author: "Alexa Young, CA"
        },
        {
            text: "Your Home Appliance saved us hundreds of dollars by repairing our refrigerator instead of replacing it. Excellent service!",
            author: "John Smith, MI"
        },
        {
            text: "Professional, reliable, and affordable. They fixed our washing machine quickly and it's been working perfectly ever since.",
            author: "Sarah Johnson, OH"
        },
        {
            text: "I was impressed by their knowledge and expertise. They diagnosed the problem immediately and had it fixed in no time.",
            author: "Mike Wilson, IN"
        },
        {
            text: "Great customer service and fair pricing. I'll definitely call them again for any appliance issues.",
            author: "Lisa Davis, IL"
        }
    ];

    let currentTestimonial = 0;
    const testimonialText = document.querySelector('.testimonial-text blockquote');
    const testimonialAuthor = document.querySelector('.testimonial-text cite');
    const dots = document.querySelectorAll('.dot');
    const prevBtn = document.querySelector('.testimonial-nav.prev');
    const nextBtn = document.querySelector('.testimonial-nav.next');

    function updateTestimonial(index) {
        if (testimonialText && testimonialAuthor) {
            testimonialText.textContent = `"${testimonials[index].text}"`;
            testimonialAuthor.textContent = testimonials[index].author;
        }

        // Update dots
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    }

    function nextTestimonial() {
        currentTestimonial = (currentTestimonial + 1) % testimonials.length;
        updateTestimonial(currentTestimonial);
    }

    function prevTestimonial() {
        currentTestimonial = (currentTestimonial - 1 + testimonials.length) % testimonials.length;
        updateTestimonial(currentTestimonial);
    }

    // Event listeners for testimonial navigation
    if (nextBtn) nextBtn.addEventListener('click', nextTestimonial);
    if (prevBtn) prevBtn.addEventListener('click', prevTestimonial);

    // Dot navigation
    dots.forEach((dot, index) => {
        dot.addEventListener('click', () => {
            currentTestimonial = index;
            updateTestimonial(currentTestimonial);
        });
    });

    // Auto-rotate testimonials
    if (testimonialText) {
        setInterval(nextTestimonial, 5000);
    }

    // Initialize image modal and fetch memes
    window.imageModal = setupImageModal();
    loadMemesFromApi().catch(console.error);
    loadBlogsFromApi().catch(console.error);
    loadSingleBlogPost().catch(console.error);

    // Blog Modal View (Read More -> modal)
    const blogList = document.querySelector('.blog-posts-container');
    if (blogList) {
        function getOrCreateBlogModal() {
            if (window._blogModalEl) return window._blogModalEl;
            const modal = document.createElement('div');
            modal.className = 'blog-modal-overlay';
            modal.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.75);
                display: none; align-items: center; justify-content: center;
                z-index: 10000; padding: 20px; box-sizing: border-box; backdrop-filter: blur(2px);
            `;
            modal.innerHTML = `
                <div class="blog-modal" style="position: relative; width: 100%; max-width: 960px; max-height: 90vh; background: #0f172a; color: #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,.35); display: flex; flex-direction: column;">
                    <button class="blog-modal-close" aria-label="Close" style="position: absolute; top: 14px; right: 14px; width: 38px; height: 38px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.15); background: rgba(15,23,42,0.7); color: #fff; font-size: 20px; cursor: pointer; display:flex; align-items:center; justify-content:center;">&times;</button>
                    <div class="blog-modal-hero" style="width: 100%; height: 320px; background: linear-gradient(135deg,#1e293b,#0f172a); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                        <img alt="" style="width:100%; height:100%; object-fit: cover; display:none;">
                        <div class="no-image" style="color:#94a3b8; font-size:14px;">No image</div>
                    </div>
                    <div class="blog-modal-content" style="padding: 26px 26px 6px 26px; flex: 1 1 auto; overflow-y: auto;">
                        <div class="blog-modal-meta" style="display:flex; gap:10px; align-items:center; margin-bottom:12px;">
                            <span class="category" style="background:#1d4ed8; color:#e0e7ff; padding:4px 10px; border-radius:999px; font-size:12px; letter-spacing:.4px; text-transform: uppercase;">Category</span>
                            <span class="date" style="color:#94a3b8; font-size:13px;">Date</span>
                        </div>
                        <h2 class="title" style="margin:0 0 12px 0; font-family: 'Playfair Display', serif; font-size: 28px; font-weight:700; color:#fff; line-height:1.25;">Title</h2>
                        <div class="body" style="font-size: 15px; line-height: 1.8; color:#cbd5e1; white-space: pre-wrap;">
                            Content
                        </div>
                        <div style="height: 18px"></div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            const closeBtn = modal.querySelector('.blog-modal-close');
            const close = () => {
                modal.style.opacity = '0';
                setTimeout(() => { modal.style.display = 'none'; }, 200);
                document.removeEventListener('keydown', escHandler);
            };
            const escHandler = (e) => { if (e.key === 'Escape') close(); };
            closeBtn.addEventListener('click', close);
            modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
            modal._close = close;
            modal._escHandler = escHandler;
            window._blogModalEl = modal;
            return modal;
        }

        async function fetchBlogById(id) {
            const res = await fetch(`${apiBase}/blogs/${id}`);
            if (!res.ok) throw new Error(`Failed to load blog: ${res.status}`);
            return res.json();
        }

        function openBlogModal(blog) {
            const modal = getOrCreateBlogModal();
            const hero = modal.querySelector('.blog-modal-hero');
            const img = hero.querySelector('img');
            const noImg = hero.querySelector('.no-image');
            const titleEl = modal.querySelector('.title');
            const catEl = modal.querySelector('.category');
            const dateEl = modal.querySelector('.date');
            const bodyEl = modal.querySelector('.body');

            const title = escapeHtml(blog.title || '');
            const category = escapeHtml(blog.category || 'Uncategorized');
            const date = blog.created_at ? new Date(blog.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
            const content = escapeHtml(blog.content || '').replace(/\n/g, '\n');
            const imageSrc = blog.image_path ? `http://localhost:3000${blog.image_path}` : '';

            if (imageSrc) {
                img.src = imageSrc;
                img.alt = title;
                img.style.display = '';
                noImg.style.display = 'none';
            } else {
                img.style.display = 'none';
                noImg.style.display = '';
            }

            titleEl.innerHTML = title;
            catEl.textContent = category;
            dateEl.textContent = date;
            bodyEl.textContent = blog.content || '';

            modal.style.display = 'flex';
            modal.style.opacity = '0';
            setTimeout(() => { modal.style.opacity = '1'; }, 10);
            if (modal._escHandler) {
                document.addEventListener('keydown', modal._escHandler);
            }
        }

        blogList.addEventListener('click', async (evt) => {
            const link = evt.target.closest('.blog-card-read-more');
            if (!link) return;
            evt.preventDefault();
            const href = link.getAttribute('href') || '';
            const match = href.match(/\/blogs\/(\d+)/);
            const id = match ? match[1] : link.dataset.id;
            if (!id) return;
            try {
                const blog = await fetchBlogById(id);
                openBlogModal(blog);
            } catch (err) {
                console.error(err);
                alert('Could not open blog post. Please try again.');
            }
        });
    }

    // Contact Form Handling
    const contactForm = document.querySelector('.contact-form');

    if (contactForm) {
        contactForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            // Extract values
            const firstName = contactForm.querySelector('input[placeholder="First Name"]').value.trim();
            const lastName = contactForm.querySelector('input[placeholder="Last Name"]').value.trim();
            const email = contactForm.querySelector('input[placeholder="Email"]').value.trim();
            const message = contactForm.querySelector('textarea[placeholder="Message"]').value.trim();

            // Basic validation
            if (!firstName || !lastName || !email || !message) {
                alert('Please fill in all fields.');
                return;
            }

            // Email validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                alert('Please enter a valid email address.');
                return;
            }

            const sendBtn = contactForm.querySelector('.send-button');
            const originalText = sendBtn.textContent;
            sendBtn.textContent = 'Sending...';
            sendBtn.disabled = true;

            try {
                const res = await fetch(`${apiBase}/contact`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ firstName, lastName, email, message })
                });

                if (!res.ok) {
                    let errMsg = 'Failed to send. Please try again.';
                    try { const data = await res.json(); if (data?.error) errMsg = data.error; } catch (_) {}
                    alert(errMsg);
                } else {
                    alert('Thank you for your message! We\'ll get back to you soon.');
                    contactForm.reset();
                }
            } catch (err) {
                console.error('Contact form submission error:', err);
                alert('Network error. Please try again later.');
            } finally {
                sendBtn.textContent = originalText;
                sendBtn.disabled = false;
            }
        });
    }

    // Smooth Scrolling for Navigation Links
    const navLinks = document.querySelectorAll('a[href^="#"]');

    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const targetElement = document.querySelector(targetId);

            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Chat Widget Functionality
    const chatButton = document.querySelector('.chat-button');

    if (chatButton) {
        chatButton.addEventListener('click', function() {
            // Simple chat simulation
            alert('Chat feature coming soon! Please use the contact form below or call us at 123-456-7890.');
        });
    }

    // Floating Action Button (Copy Phone)
    const phoneFab = document.querySelector('.phone-fab');

    if (phoneFab) {
        const phoneSpan = phoneFab.querySelector('span');
        const originalText = phoneSpan.textContent;
        const phoneNumber = phoneFab.dataset.phone;

        phoneFab.addEventListener('click', (event) => {
            event.preventDefault();

            navigator.clipboard.writeText(phoneNumber).then(() => {
                phoneSpan.textContent = 'Copied!';
                setTimeout(() => {
                    phoneSpan.textContent = originalText;
                }, 2000); // Revert back after 2 seconds
            }).catch(err => {
                console.error('Could not copy text: ', err);
                alert('Failed to copy number. Please try again.');
            });
        });
    }

    // Scroll-in animations (Intersection Observer)
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px' // Animate a little before it's fully in view
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target); // Animate only once
            }
        });
    }, observerOptions);

    // Add animation to sections
    const sections = document.querySelectorAll('section');
    sections.forEach(section => {
        section.style.opacity = '0';
        section.style.transform = 'translateY(20px)';
        section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(section);
    });

    // Header scroll effect
    const header = document.querySelector('.header');
    let lastScrollY = window.scrollY;
    let ticking = false;

    function updateHeader() {
        const scrollY = window.scrollY;

        if (header) {
            // Add scrolled class when page is scrolled
            header.classList.toggle('header-scrolled', scrollY > 50);
            
            // Hide header when scrolling down, show when scrolling up
            if (scrollY > lastScrollY && scrollY > 100) { // Hides after scrolling 100px down
                header.classList.add('header-hidden');
            } else {
                header.classList.remove('header-hidden');
            }
        }
        lastScrollY = scrollY;
        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                updateHeader();
            });
            ticking = true;
        }
    });


    // Parallax Scroll Effect (stable, single listener, viewport-relative)
    function initParallax() {
        const sections = Array.from(document.querySelectorAll('.parallax-section'));
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const isNarrow = window.innerWidth <= 1024;

        // Remove previous scroll handler if it exists
        if (window._parallaxHandler) {
            window.removeEventListener('scroll', window._parallaxHandler);
            window._parallaxHandler = null;
        }

        // If disabled or nothing to do, reset transforms and exit
        if (reduceMotion || isNarrow || sections.length === 0) {
            sections.forEach(sec => {
                const content = sec.querySelector('.parallax-content');
                if (content) content.style.transform = '';
            });
            return;
        }

        const update = () => {
            const vh = window.innerHeight;
            sections.forEach(sec => {
                const content = sec.querySelector('.parallax-content');
                if (!content) return;

                const rect = sec.getBoundingClientRect();
                // Skip if completely out of view
                if (rect.bottom < 0 || rect.top > vh) return;

                const speed = parseFloat(sec.dataset.speed || '0.5');
                // Distance of section center from viewport center
                const center = rect.top + rect.height / 2;
                const viewportCenter = vh / 2;
                const distanceFromCenter = center - viewportCenter;
                // Tuned factor for a subtle effect
                const y = -distanceFromCenter * 0.15 * speed;
                content.style.transform = `translate3d(0, ${y}px, 0)`;
            });
        };

        window._parallaxHandler = () => {
            if (!window._parallaxRAF) {
                window._parallaxRAF = requestAnimationFrame(() => {
                    window._parallaxRAF = null;
                    update();
                });
            }
        };

        window.addEventListener('scroll', window._parallaxHandler, { passive: true });
        // Initial paint
        update();
    }

    // Initialize parallax effect
    initParallax();
    
    // Recalculate on resize
    window.addEventListener('resize', debounce(initParallax, 150));
});

// Resize handler with debounce
// This is an example. You can add specific resize logic here if needed.
// window.addEventListener('resize', debounce(function() {
//     console.log('Window resized');
// }, 250));
