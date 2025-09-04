// Sidebar and Add New Section Toggle
document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.querySelector('.sidebar');
    const toggleBtn = document.querySelector('.toggle-btn');
    const closeBtn = document.querySelector('.close-btn'); // Sidebar close button
    const content = document.querySelector('.content');
    const addNewButtons = document.querySelectorAll('.add-new-btn');
    const closeFormButtons = document.querySelectorAll('.add-new-section .close-btn');
    const sections = new Map([
        ['blog-form', document.getElementById('blog-form')],
        ['meme-form', document.getElementById('meme-form')]
    ]);

    // Sidebar toggle functionality
    toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('active');
        content.classList.toggle('shifted');
    });

    closeBtn.addEventListener('click', () => {
        sidebar.classList.remove('active');
        content.classList.remove('shifted');
    });

    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 768 && !sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
            sidebar.classList.remove('active');
            content.classList.remove('shifted');
        }
    });

    // Add New section toggle functionality
    addNewButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = button.getAttribute('data-target');
            const targetSection = sections.get(targetId);

            if (targetSection) {
                const isActive = targetSection.classList.contains('active');
                // Hide all sections first
                sections.forEach((section) => section.classList.remove('active'));
                // Toggle only the target section if it wasn't active
                if (!isActive) {
                    targetSection.classList.add('active');
                }
            }
        });
    });

    // Close form section functionality
    closeFormButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const section = button.closest('.add-new-section');
            if (section) {
                section.classList.remove('active');
            }
        });
    });

    // Keyboard accessibility
    addNewButtons.forEach(button => {
        button.setAttribute('tabindex', '0');
        button.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                button.click();
            }
        });
    });

    closeFormButtons.forEach(button => {
        button.setAttribute('tabindex', '0');
        button.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                button.click();
            }
        });
    });
});


const apiBase = 'http://localhost:3000/api'; // Update to your backend URL

// Escape for safe HTML/attribute insertion
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let contactsCache = new Map();

// Load Blogs
async function loadBlogs() {
  try {
    const response = await fetch(`${apiBase}/blogs`);    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const blogs = await response.json();
    const tbody = document.querySelector('#blog-table tbody');
    if (!tbody) return;    tbody.innerHTML = blogs.map(blog => {
      const title = escapeHtml(blog.title);
      const category = blog.category ? escapeHtml(blog.category) : 'None';
      const content = escapeHtml(blog.content);
      const dateStr = new Date(blog.created_at).toLocaleDateString();
      return `
      <tr>
        <td>${title}</td>
        <td>${category}</td>
        <td>${dateStr}</td>
        <td>
          <button type="button" class="btn btn-outline-primary btn-sm edit-blog-btn"
                  data-id="${blog.id}"
                  data-title="${title}"
                  data-content="${content}"
                  data-category="${blog.category ? escapeHtml(blog.category) : ''}">Edit</button>
          <button type="button" class="btn btn-outline-danger btn-sm delete-blog-btn" data-id="${blog.id}">Delete</button>
        </td>
      </tr>`;
    }).join('');
  } catch (error) {
    console.error('Error loading blogs:', error);
    alert('Failed to load blogs. See console for details.');
  }
}

// Load Contacts
async function loadContacts() {
  try {
    const response = await fetch(`${apiBase}/contacts`);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const contacts = await response.json();
    contactsCache = new Map(contacts.map(c => [String(c.id), c]));
    const tbody = document.querySelector('#contact-table tbody');
    if (!tbody) return;
    tbody.innerHTML = contacts.map(c => {
      const name = `${escapeHtml(c.first_name)} ${escapeHtml(c.last_name)}`;
      const email = escapeHtml(c.email);
      const message = escapeHtml(c.message);
      const dateStr = new Date(c.created_at).toLocaleString();
      return `
      <tr>
        <td>${name}</td>
        <td><a href="mailto:${email}">${email}</a></td>
        <td style="max-width:400px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${message}">${message}</td>
        <td>${dateStr}</td>
        <td>
          <button type="button" class="btn btn-outline-secondary btn-sm view-contact-btn" data-id="${c.id}">View</button>
          <button type="button" class="btn btn-outline-danger btn-sm delete-contact-btn" data-id="${c.id}">Delete</button>
        </td>
      </tr>`;
    }).join('');
  } catch (error) {
    console.error('Error loading contacts:', error);
    alert('Failed to load contacts. See console for details.');
  }
}

// Delete Contact
async function deleteContact(id) {
  if (!confirm('Are you sure you want to delete this contact message?')) return;
  try {
    const response = await fetch(`${apiBase}/contacts/${id}`, { method: 'DELETE' });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP error! status: ${response.status}`);
    }
    loadContacts();
  } catch (error) {
    console.error('Error deleting contact:', error);
    alert(`Failed to delete contact: ${error.message}`);
  }
}

function openViewContactModal(id) {
  const data = contactsCache.get(String(id));
  if (!data) {
    alert('Contact not found.');
    return;
  }
  const modalId = 'view-contact-modal';
  let modalEl = document.getElementById(modalId);
  if (!modalEl) {
    const markup = `
      <div class="modal fade" id="${modalId}" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Contact Message</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <dl class="row mb-0">
                <dt class="col-sm-3">Name</dt>
                <dd class="col-sm-9" id="view-contact-name"></dd>
                <dt class="col-sm-3">Email</dt>
                <dd class="col-sm-9"><a href="#" id="view-contact-email-link"><span id="view-contact-email"></span></a></dd>
                <dt class="col-sm-3">Date</dt>
                <dd class="col-sm-9" id="view-contact-date"></dd>
                <dt class="col-sm-3">Message</dt>
                <dd class="col-sm-9"><pre class="mb-0" style="white-space: pre-wrap; word-wrap: break-word;" id="view-contact-message"></pre></dd>
              </dl>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML('beforeend', markup);
    modalEl = document.getElementById(modalId);
  }
  const nameEl = modalEl.querySelector('#view-contact-name');
  const emailSpan = modalEl.querySelector('#view-contact-email');
  const emailLink = modalEl.querySelector('#view-contact-email-link');
  const dateEl = modalEl.querySelector('#view-contact-date');
  const msgEl = modalEl.querySelector('#view-contact-message');

  const name = `${data.first_name || ''} ${data.last_name || ''}`.trim();
  const email = data.email || '';
  const dateStr = data.created_at ? new Date(data.created_at).toLocaleString() : '';

  if (nameEl) nameEl.textContent = name;
  if (emailSpan) emailSpan.textContent = email;
  if (emailLink) emailLink.href = email ? `mailto:${email}` : '#';
  if (dateEl) dateEl.textContent = dateStr;
  if (msgEl) msgEl.textContent = data.message || '';

  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

// Load Memes
async function loadMemes() {
  try {
    const response = await fetch(`${apiBase}/memes`);    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const memes = await response.json();
    const tbody = document.querySelector('#meme-table tbody');
    if (!tbody) return;    tbody.innerHTML = memes.map(meme => {
      const title = escapeHtml(meme.title);
      const dateStr = new Date(meme.created_at).toLocaleDateString();
      return `
      <tr>
        <td>${title}</td>
        <td>${dateStr}</td>
        <td>
          <button type="button" class="btn btn-outline-primary btn-sm edit-meme-btn" data-id="${meme.id}" data-title="${title}">Edit</button>
          <button type="button" class="btn btn-outline-danger btn-sm delete-meme-btn" data-id="${meme.id}">Delete</button>
        </td>
      </tr>`;
    }).join('');
  } catch (error) {
    console.error('Error loading memes:', error);
    alert('Failed to load memes. See console for details.');
  }
}

// Add Blog
document.getElementById('add-blog-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  try {
    const response = await fetch(`${apiBase}/blogs`, {
      method: 'POST',
      body: formData
    });
    if (response.ok) {
      const panel = document.getElementById('blog-form');
      if (panel) panel.classList.remove('active');
      e.target.reset();
      loadBlogs();
    } else {
      console.error('Error adding blog:', await response.text());
    }
  } catch (error) {
    console.error('Error:', error);
  }
});

// Add Meme
document.getElementById('add-meme-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  try {
    const response = await fetch(`${apiBase}/memes`, {
      method: 'POST',
      body: formData
    });
    if (response.ok) {
      const panel = document.getElementById('meme-form');
      if (panel) panel.classList.remove('active');
      e.target.reset();
      loadMemes();
    } else {
      console.error('Error adding meme:', await response.text());
    }
  } catch (error) {
    console.error('Error:', error);
  }
});

// Delete Blog
async function deleteBlog(id) {
  if (confirm('Are you sure you want to delete this blog?')) {
    try {
      const response = await fetch(`${apiBase}/blogs/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        loadBlogs();
      } else {
        const errData = await response.json();
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Error deleting blog:', error);
      alert(`Failed to delete blog: ${error.message}`);
    }
  }
}

// Delete Meme
async function deleteMeme(id) {
  if (confirm('Are you sure you want to delete this meme?')) {
    try {
      const response = await fetch(`${apiBase}/memes/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        loadMemes();
      } else {
        const errData = await response.json();
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Error deleting meme:', error);
      alert(`Failed to delete meme: ${error.message}`);
    }
  }
}

// Open Edit Blog Modal
function openEditBlogModal(id, title, content, category) {
  const modalEl = document.getElementById('edit-blog-modal');
  if (!modalEl) return;
  const modal = new bootstrap.Modal(modalEl);
  document.getElementById('edit-blog-id').value = id;
  document.getElementById('edit-blog-title').value = title;
  document.getElementById('edit-blog-content').value = content;
  document.getElementById('edit-blog-category').value = category || '';
  modal.show();
}

// Open Edit Meme Modal
function openEditMemeModal(id, title) {
  const modalEl = document.getElementById('edit-meme-modal');
  if (!modalEl) return;
  const modal = new bootstrap.Modal(modalEl);
  document.getElementById('edit-meme-id').value = id;
  document.getElementById('edit-meme-title').value = title;
  modal.show();
}

// Edit Blog
document.getElementById('edit-blog-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const id = formData.get('id');
  try {
    const response = await fetch(`${apiBase}/blogs/${id}`, {
      method: 'PUT',
      body: formData
    });
    if (response.ok) {
      bootstrap.Modal.getInstance(document.getElementById('edit-blog-modal'))?.hide();
      loadBlogs();
    } else {
      console.error('Error editing blog:', await response.text());
    }
  } catch (error) {
    console.error('Error:', error);
  }
});

// Edit Meme
document.getElementById('edit-meme-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const id = formData.get('id');
  try {
    const response = await fetch(`${apiBase}/memes/${id}`, {
      method: 'PUT',
      body: formData
    });
    if (response.ok) {
      bootstrap.Modal.getInstance(document.getElementById('edit-meme-modal'))?.hide();
      loadMemes();
    } else {
      console.error('Error editing meme:', await response.text());
    }
  } catch (error) {
    console.error('Error:', error);
  }
});

// Delegate edit button clicks to avoid inline onclick with unescaped content
document.addEventListener('click', (e) => {
  // Edit Blog
  const blogBtn = e.target.closest('.edit-blog-btn');
  if (blogBtn) {
    openEditBlogModal(
      blogBtn.dataset.id,
      blogBtn.dataset.title,
      blogBtn.dataset.content,
      blogBtn.dataset.category || ''
    );
    return; // prevent other handlers
  }

  // Edit Meme
  const memeBtn = e.target.closest('.edit-meme-btn');
  if (memeBtn) {
    openEditMemeModal(
      memeBtn.dataset.id,
      memeBtn.dataset.title
    );
    return;
  }

  // Delete Blog
  const deleteBlogBtn = e.target.closest('.delete-blog-btn');
  if (deleteBlogBtn) {
    deleteBlog(deleteBlogBtn.dataset.id);
    return;
  }

  // Delete Meme
  const deleteMemeBtn = e.target.closest('.delete-meme-btn');
  if (deleteMemeBtn) {
    deleteMeme(deleteMemeBtn.dataset.id);
    return;
  }

  // View Contact
  const viewContactBtn = e.target.closest('.view-contact-btn');
  if (viewContactBtn) {
    openViewContactModal(viewContactBtn.dataset.id);
    return;
  }

  // Delete Contact
  const deleteContactBtn = e.target.closest('.delete-contact-btn');
  if (deleteContactBtn) {
    deleteContact(deleteContactBtn.dataset.id);
    return;
  }
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  loadBlogs();
  loadMemes();
  loadContacts();
});
