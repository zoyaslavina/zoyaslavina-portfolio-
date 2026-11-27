/**
 * Portfolio Website - Interactive Features
 * Vanilla JavaScript, no dependencies
 */

(function() {
  'use strict';

  function updateCopyrightYear() {
    const year = document.getElementById('copyright-year');
    if (year) year.textContent = new Date().getFullYear();
  }

  // ===== Bio Toggle =====
  function initBioToggle() {
    const toggle = document.getElementById('bio-toggle');
    const expanded = document.getElementById('bio-expanded');
    const scrollIndicator = document.getElementById('scroll-indicator');

    if (!toggle || !expanded) return;

    toggle.addEventListener('click', function() {
      const isExpanded = expanded.classList.toggle('active');
      toggle.setAttribute('aria-expanded', isExpanded);
      expanded.setAttribute('aria-hidden', !isExpanded);
      toggle.textContent = isExpanded ? 'Read less' : 'Read more';

      // Show/hide scroll indicator
      if (scrollIndicator) {
        scrollIndicator.classList.toggle('visible', isExpanded);
      }

      // Reset scroll position when collapsing
      if (!isExpanded) {
        expanded.scrollTop = 0;
      }
    });

    // Hide indicator when scrolled near bottom
    if (expanded && scrollIndicator) {
      expanded.addEventListener('scroll', function() {
        const isNearBottom = expanded.scrollHeight - expanded.scrollTop <= expanded.clientHeight + 50;
        scrollIndicator.classList.toggle('visible', !isNearBottom && expanded.classList.contains('active'));
      });
    }
  }

  // ===== Smooth Scroll for Navigation =====
  function initSmoothScroll() {
    const navLinks = document.querySelectorAll('.nav-link');

    navLinks.forEach(function(link) {
      link.addEventListener('click', function(e) {
        const href = this.getAttribute('href');

        if (href.startsWith('#')) {
          e.preventDefault();
          const target = document.querySelector(href);

          if (target) {
            const navHeight = document.querySelector('.nav').offsetHeight;
            const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 20;

            window.scrollTo({
              top: targetPosition,
              behavior: 'smooth'
            });

            // Update URL without triggering scroll
            history.pushState(null, null, href);
          }
        }
      });
    });
  }

  // ===== Intersection Observer for Keyword Highlights =====
  function initHighlightObserver() {
    const highlights = document.querySelectorAll('[data-highlight]');

    if (!highlights.length || !('IntersectionObserver' in window)) return;

    const observerOptions = {
      threshold: 0.5,
      rootMargin: '0px 0px -100px 0px'
    };

    const highlightObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          // Add pulse animation class
          entry.target.classList.add('pulse');

          // Remove observer after animation (one-time only)
          highlightObserver.unobserve(entry.target);

          // Remove class after animation completes
          setTimeout(function() {
            entry.target.classList.remove('pulse');
          }, 600);
        }
      });
    }, observerOptions);

    highlights.forEach(function(highlight) {
      highlightObserver.observe(highlight);
    });
  }

  // ===== Intersection Observer for Section Animations =====
  function initSectionAnimations() {
    const sections = document.querySelectorAll('.section');

    if (!sections.length || !('IntersectionObserver' in window)) return;

    // Add initial state
    sections.forEach(function(section) {
      if (!section.classList.contains('hero')) {
        section.style.opacity = '0';
        section.style.transform = 'translateY(20px)';
        section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
      }
    });

    const sectionObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
          sectionObserver.unobserve(entry.target);
        }
      });
    }, {
      // 0, not a fraction: the gallery is many screens tall, so 10% of it never fits in view
      threshold: 0,
      rootMargin: '0px 0px -50px 0px'
    });

    sections.forEach(function(section) {
      if (!section.classList.contains('hero')) {
        sectionObserver.observe(section);
      }
    });
  }

  // ===== Dynamic Timeline Positioning =====
  function initDynamicTimeline() {
    const years = document.querySelector('.timeline-years');
    const bars = document.querySelectorAll('.duration-bar[data-start-date]');
    if (!years || !bars.length) return;

    // Size the track to its rows so concurrent roles can have separate labels.
    let rowCount = 0;
    bars.forEach(function(bar) {
      const row = Number(bar.dataset.row);
      bar.style.setProperty('--row', row);
      rowCount = Math.max(rowCount, row + 1);
    });
    const timeline = years.closest('.timeline');
    timeline.style.setProperty('--timeline-rows', rowCount);

    const today = new Date();
    const currentYear = today.getUTCFullYear();
    const firstYear = Math.min(...Array.from(bars, function(bar) {
      return new Date(bar.dataset.startDate).getUTCFullYear();
    }));
    // Add horizontal space as years accumulate, keeping short-event labels
    // readable beside their intervals instead of squeezing the shared rows.
    timeline.style.setProperty('--timeline-min-width', ((currentYear + 1 - firstYear) * 220 + 40) + 'px');
    // Calendar boundaries keep January labels and event dates on the same scale.
    // Keep the full history visible as the current year advances.
    const oldest = Date.UTC(firstYear, 0, 1);
    const newest = Date.UTC(currentYear + 1, 0, 1);
    const position = function(date) {
      return 100 * (newest - date) / (newest - oldest);
    };

    years.replaceChildren();
    for (let year = currentYear + 1; year >= firstYear; year--) {
      const marker = document.createElement('span');
      marker.className = 'year-marker';
      marker.textContent = year;
      marker.style.left = position(Date.UTC(year, 0, 1)) + '%';
      years.appendChild(marker);
    }

    const ranges = new Map();
    bars.forEach(function(bar) {
      const start = new Date(bar.dataset.startDate);
      const end = bar.dataset.endDate ? new Date(bar.dataset.endDate) : today;
      // Recorded end dates are inclusive: Jan–Feb ends at the March boundary.
      if (bar.dataset.endDate) end.setUTCDate(end.getUTCDate() + 1);
      const left = position(end);
      const right = position(start);
      bar.style.setProperty('--bar-left', left + '%');
      bar.style.setProperty('--bar-width', (right - left) + '%');
      ranges.set(bar.dataset.id, { bar, left, right });
    });

    bars.forEach(function(bar) {
      const previous = ranges.get(bar.dataset.follows);
      const current = ranges.get(bar.dataset.id);
      if (!previous || bar.dataset.datePrecision !== 'month' ||
          previous.bar.dataset.datePrecision !== 'month' || previous.left >= current.right) return;

      // A confirmed sequence can share a reported month without overlapping in
      // reality. Split that uncertain month visually, leaving an 8px break.
      // This is a display boundary, not an inferred day of employment.
      const boundary = (previous.left + current.right) / 2;
      bar.style.setProperty('--bar-width', 'calc(' + (boundary - current.left) + '% - 4px)');
      previous.bar.style.setProperty('--bar-left', 'calc(' + boundary + '% + 4px)');
      previous.bar.style.setProperty('--bar-width', 'calc(' + (previous.right - boundary) + '% - 4px)');
    });
  }

  // ===== Timeline Bar Click to Expand =====
  function initTimelineBarClicks() {
    const bars = document.querySelectorAll('.duration-bar[data-id]');
    const wrapper = document.getElementById('timeline-wrapper');

    if (!bars.length) return;

    const popups = new Map();
    bars.forEach(function(bar) {
      const popup = bar.querySelector('.timeline-popup');
      if (!popup) return;
      popup.id = 'timeline-popup-' + bar.dataset.id;
      bar.setAttribute('aria-controls', popup.id);
      popups.set(bar, popup);
    });

    function closePopup(bar) {
      bar.classList.remove('active');
      bar.setAttribute('aria-expanded', 'false');
      const popup = popups.get(bar);
      if (popup) {
        popup.classList.remove('is-open');
        if (popup.parentElement !== bar) bar.appendChild(popup);
      }
    }

    // Function to position popup within bounds
    function positionPopup(bar) {
      const popup = popups.get(bar);
      if (!popup || !wrapper) return;

      popup.style.removeProperty('max-height');

      // Measure the rendered card, including responsive widths and wrapped text.
      requestAnimationFrame(function() {
        if (!bar.classList.contains('active')) return;
        const barRect = bar.getBoundingClientRect();
        const wrapperRect = wrapper.getBoundingClientRect();
        const labelRect = bar.querySelector('.bar-label')?.getBoundingClientRect() || barRect;
        const nav = document.querySelector('.nav');
        const topBound = nav ? nav.getBoundingClientRect().bottom + 10 : 10;
        const bottomBound = window.innerHeight - 10;
        if (barRect.bottom <= topBound || barRect.top >= bottomBound ||
            Math.max(barRect.right, labelRect.right) <= Math.max(0, wrapperRect.left) ||
            Math.min(barRect.left, labelRect.left) >= Math.min(window.innerWidth, wrapperRect.right)) {
          closePopup(bar);
          return;
        }
        const popupWidth = popup.offsetWidth;
        const popupHeight = popup.offsetHeight;
        const gap = 15;
        const leftBound = Math.max(wrapperRect.left + 10, 16);
        const rightBound = Math.min(wrapperRect.right - 10, document.documentElement.clientWidth - 16);
        const barCenter = barRect.left + (barRect.width / 2);
        const popupLeft = Math.max(leftBound, Math.min(barCenter - popupWidth / 2, rightBound - popupWidth));
        popup.style.left = popupLeft + 'px';

        const spaceBelow = Math.max(0, bottomBound - barRect.bottom - gap);
        const spaceAbove = Math.max(0, barRect.top - topBound - gap);
        const openAbove = spaceBelow < popupHeight && spaceAbove > spaceBelow;
        const availableHeight = openAbove ? spaceAbove : spaceBelow;
        popup.style.maxHeight = Math.min(bottomBound - topBound, Math.max(120, availableHeight)) + 'px';
        const displayedHeight = popup.offsetHeight;
        const targetTop = openAbove ? barRect.top - gap - displayedHeight : barRect.bottom + gap;
        popup.style.top = Math.max(topBound, Math.min(targetTop, bottomBound - displayedHeight)) + 'px';
      });
    }

    // Click handler for bars
    bars.forEach(function(bar) {
      bar.addEventListener('click', function(e) {
        e.stopPropagation();
        if (e.target.closest('.timeline-popup')) return;
        const isActive = this.classList.contains('active');

        bars.forEach(closePopup);

        // Toggle this one
        if (!isActive) {
          this.getAnimations().forEach(function(animation) { animation.cancel(); });
          this.classList.add('active');
          this.setAttribute('aria-expanded', 'true');
          // Float above the page instead of reserving blank scroll-container
          // space. Moving to body also escapes clipping and animated ancestors.
          const popup = popups.get(this);
          document.body.appendChild(popup);
          popup.classList.add('is-open');
          positionPopup(this);
        }
      });

      // Keyboard support
      bar.addEventListener('keydown', function(e) {
        if (e.target !== this) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.click();
          if (this.classList.contains('active')) {
            requestAnimationFrame(() => popups.get(this).querySelector('.popup-close').focus({ preventScroll: true }));
          }
        }
      });
    });

    // Close button handler
    popups.forEach(function(popup, bar) {
      popup.querySelector('.popup-close').addEventListener('click', function(e) {
        e.stopPropagation();
        closePopup(bar);
        bar.focus({ preventScroll: true });
      });
    });

    // Close on click outside
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.duration-bar, .timeline-popup')) bars.forEach(closePopup);
    });

    // Close on Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        const activeBar = document.querySelector('.duration-bar.active');
        bars.forEach(closePopup);
        if (activeBar) activeBar.focus({ preventScroll: true });
      }
    });

    function repositionActivePopup() {
      const activeBar = document.querySelector('.duration-bar.active');
      if (activeBar) positionPopup(activeBar);
    }

    // Keep cards within the visible bounds after scrolling, resizing or font loading.
    if (wrapper) {
      wrapper.addEventListener('scroll', repositionActivePopup, { passive: true });
    }
    window.addEventListener('resize', repositionActivePopup);
    window.addEventListener('scroll', repositionActivePopup, { passive: true });
    if (document.fonts) document.fonts.ready.then(repositionActivePopup);
  }

  // ===== Timeline Bar Staggered Animation =====
  function initTimelineAnimation() {
    const bars = document.querySelectorAll('.duration-bar');

    if (!bars.length || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

    const timelineObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const bars = entry.target.querySelectorAll('.duration-bar');
          bars.forEach(function(bar, index) {
            // The animation releases opacity/transform when finished, so an open
            // popup never inherits a persistent translucent parent.
            bar.animate([
              { opacity: 0, transform: 'translateX(-20px)' },
              { opacity: 1, transform: 'translateX(0)' }
            ], { duration: 500, delay: index * 80, easing: 'ease', fill: 'backwards' });
          });
          timelineObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.2
    });

    const track = document.querySelector('.timeline-track');
    if (track) {
      timelineObserver.observe(track);
    }
  }

  // ===== Active Navigation Highlighting =====
  function initActiveNavHighlight() {
    const sections = document.querySelectorAll('.section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    if (!sections.length || !navLinks.length || !('IntersectionObserver' in window)) return;

    const navObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');

          navLinks.forEach(function(link) {
            link.classList.remove('active');
            if (link.getAttribute('href') === '#' + id) {
              link.classList.add('active');
            }
          });
        }
      });
    }, {
      threshold: 0.3,
      rootMargin: '-100px 0px -50% 0px'
    });

    sections.forEach(function(section) {
      navObserver.observe(section);
    });
  }

  // ===== Keyboard Navigation Enhancement =====
  function initKeyboardNav() {
    // Allow Enter key to activate buttons and links
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && document.activeElement.matches('.bio-toggle, .card-link, .contact-link')) {
        e.preventDefault();
        document.activeElement.click();
      }
    });
  }

  // ===== Timeline Drag-to-Scroll =====
  function initTimelineDrag() {
    const wrapper = document.getElementById('timeline-wrapper');
    if (!wrapper) return;

    let isDown = false;
    let startX;
    let scrollLeft;
    let hasDragged = false;

    wrapper.addEventListener('mousedown', function(e) {
      // Ignore if clicking on a link, button, or duration bar
      if (e.target.closest('a, button, .duration-bar')) return;

      isDown = true;
      hasDragged = false;
      wrapper.classList.add('dragging');
      startX = e.pageX - wrapper.offsetLeft;
      scrollLeft = wrapper.scrollLeft;
    });

    wrapper.addEventListener('mouseleave', function() {
      isDown = false;
      wrapper.classList.remove('dragging');
    });

    wrapper.addEventListener('mouseup', function() {
      isDown = false;
      wrapper.classList.remove('dragging');
    });

    wrapper.addEventListener('mousemove', function(e) {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - wrapper.offsetLeft;
      const walk = (x - startX) * 2; // Scroll speed multiplier
      wrapper.scrollLeft = scrollLeft - walk;
    });

    // Touch support for mobile
    let touchStartX;
    let touchScrollLeft;

    wrapper.addEventListener('touchstart', function(e) {
      touchStartX = e.touches[0].pageX - wrapper.offsetLeft;
      touchScrollLeft = wrapper.scrollLeft;
    }, { passive: true });

    wrapper.addEventListener('touchmove', function(e) {
      if (!touchStartX) return;
      const x = e.touches[0].pageX - wrapper.offsetLeft;
      const walk = (x - touchStartX) * 1.5;
      wrapper.scrollLeft = touchScrollLeft - walk;
    }, { passive: true });

    wrapper.addEventListener('touchend', function() {
      touchStartX = null;
    });
  }

  // ===== Blog Drag-to-Scroll =====
  function initBooksDrag() {
    var wrapper = document.querySelector('.books-scroll-wrapper');
    var grid = wrapper && wrapper.querySelector('.books-grid');
    if (!wrapper || !grid) return;

    var isDown = false;
    var startX, scrollLeft;

    wrapper.addEventListener('mousedown', function(e) {
      isDown = true;
      wrapper.classList.add('dragging');
      startX = e.pageX - grid.offsetLeft;
      scrollLeft = grid.scrollLeft;
      e.preventDefault();
    });
    wrapper.addEventListener('mouseleave', function() { isDown = false; wrapper.classList.remove('dragging'); });
    wrapper.addEventListener('mouseup',    function() { isDown = false; wrapper.classList.remove('dragging'); });
    wrapper.addEventListener('mousemove', function(e) {
      if (!isDown) return;
      e.preventDefault();
      grid.scrollLeft = scrollLeft - (e.pageX - grid.offsetLeft - startX) * 2;
    });

    var touchStartX = null, touchScrollLeft = null;
    wrapper.addEventListener('touchstart', function(e) {
      touchStartX = e.touches[0].pageX - grid.offsetLeft;
      touchScrollLeft = grid.scrollLeft;
    }, { passive: true });
    wrapper.addEventListener('touchmove', function(e) {
      if (!touchStartX) return;
      grid.scrollLeft = touchScrollLeft - (e.touches[0].pageX - grid.offsetLeft - touchStartX) * 1.5;
    }, { passive: true });
    wrapper.addEventListener('touchend', function() { touchStartX = null; });
  }

  function initBlogDrag() {
    var wrapper = document.getElementById('blog-scroll-wrapper');
    var grid = wrapper && wrapper.querySelector('.blog-grid');
    if (!wrapper || !grid) return;

    var isDown = false;
    var startX;
    var scrollLeft;

    wrapper.addEventListener('mousedown', function(e) {
      if (e.target.closest('.blog-card button')) return;
      isDown = true;
      wrapper.classList.add('dragging');
      startX = e.pageX - grid.offsetLeft;
      scrollLeft = grid.scrollLeft;
      e.preventDefault();
    });

    wrapper.addEventListener('mouseleave', function() {
      isDown = false;
      wrapper.classList.remove('dragging');
    });

    wrapper.addEventListener('mouseup', function() {
      isDown = false;
      wrapper.classList.remove('dragging');
    });

    wrapper.addEventListener('mousemove', function(e) {
      if (!isDown) return;
      e.preventDefault();
      var x = e.pageX - grid.offsetLeft;
      var walk = (x - startX) * 2;
      grid.scrollLeft = scrollLeft - walk;
    });

    var touchStartX = null;
    var touchScrollLeft = null;

    wrapper.addEventListener('touchstart', function(e) {
      touchStartX = e.touches[0].pageX - grid.offsetLeft;
      touchScrollLeft = grid.scrollLeft;
    }, { passive: true });

    wrapper.addEventListener('touchmove', function(e) {
      if (!touchStartX) return;
      var x = e.touches[0].pageX - grid.offsetLeft;
      var walk = (x - touchStartX) * 1.5;
      grid.scrollLeft = touchScrollLeft - walk;
    }, { passive: true });

    wrapper.addEventListener('touchend', function() {
      touchStartX = null;
    });
  }

  // ===== Reduce Motion Check =====
  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // ===== Blog Instant View Modal =====
  function initBlogModals() {
    const blogButtons = document.querySelectorAll('.blog-instant-view');

    blogButtons.forEach(function(button) {
      const blogId = button.getAttribute('data-blog');
      const modalId = 'blog-modal-' + blogId.split('-')[1];
      const modal = document.getElementById(modalId);

      if (!modal) return;

      const closeBtn = modal.querySelector('.blog-modal-close');
      const overlay = modal.querySelector('.blog-modal-overlay');

      function openModal() {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        button.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        if (closeBtn) closeBtn.focus();
      }

      function closeModal() {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        button.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        button.focus();
      }

      button.addEventListener('click', openModal);

      if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
      }

      if (overlay) {
        overlay.addEventListener('click', closeModal);
      }

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
          closeModal();
        }
      });
    });
  }

  // ===== Mode Switch (SPA toggle) =====
  function initModeSwitch() {
    var btns = document.querySelectorAll('.mode-toggle button[data-mode]');
    if (!btns.length) return;

    function setMode(mode) {
      document.body.classList.remove('mode-work', 'mode-photography');
      document.body.classList.add('mode-' + mode);
      btns.forEach(function(b) {
        var active = b.dataset.mode === mode;
        b.classList.toggle('mode-option--active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (mode === 'photography' && window.buildPhotographyGallery) {
        window.buildPhotographyGallery();
      }
      if (mode === 'photography') {
        var navLikes = document.getElementById('photo-nav-likes');
        if (navLikes) {
          try {
            var dayKey = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
            var liked = JSON.parse(localStorage.getItem('gallery_liked_' + dayKey) || '[]');
            var rem = Math.max(0, 3 - liked.length);
            navLikes.textContent = rem === 0
              ? 'no likes left today'
              : rem + (rem === 1 ? ' like' : ' likes') + ' left today';
          } catch (e) {}
        }
      }
    }

    btns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        setMode(this.dataset.mode);
      });
    });

    // Clicking the track itself toggles to the other mode
    var track = document.querySelector('.toggle-track');
    if (track) {
      track.addEventListener('click', function() {
        var isWork = document.body.classList.contains('mode-work');
        setMode(isWork ? 'photography' : 'work');
      });
    }

    setMode('work'); // default
  }

  // ===== Initialize All Features =====
  // ===== Dynamic Nav Height =====
  function updateNavHeight() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    document.documentElement.style.setProperty('--nav-height', nav.offsetHeight + 'px');
  }

  function init() {
    updateCopyrightYear();
    updateNavHeight();

    if (window.ResizeObserver) {
      new ResizeObserver(updateNavHeight).observe(document.querySelector('.nav'));
    } else {
      var _navResizeTimer;
      window.addEventListener('resize', function() {
        clearTimeout(_navResizeTimer);
        _navResizeTimer = setTimeout(updateNavHeight, 100);
      });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateNavHeight);
    }

    initDynamicTimeline();
    initBioToggle();
    initSmoothScroll();
    initKeyboardNav();
    initTimelineDrag();
    initBooksDrag();
    initBlogDrag();
    initTimelineBarClicks();
    initBlogModals();
    initModeSwitch();

    // Only initialize animations if user doesn't prefer reduced motion
    if (!prefersReducedMotion()) {
      initHighlightObserver();
      initSectionAnimations();
      initTimelineAnimation();
    }

    initActiveNavHighlight();
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
