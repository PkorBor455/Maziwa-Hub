// The portal runs on a different port from the API, so this is a cross-origin
// request. The server must allow it with CORS, otherwise the browser blocks it.
const API = 'http://localhost:3000';

const farmerInput = document.getElementById('farmerNo');
const tokenInput = document.getElementById('token');
const loadBtn = document.getElementById('loadBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const rowsBody = document.getElementById('rows');
const message = document.getElementById('message');
const pageInfo = document.getElementById('pageInfo');

let page = 1;
let limit = 5;          // five rows at a time
let totalPages = 1;
let loaded = false;

function showMessage(text, kind) {
  message.textContent = text;
  message.className = kind || '';
}

function formatMoney(value) {
  return Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function loadPage() {
  const farmerNo = farmerInput.value.trim().toUpperCase();
  const token = tokenInput.value.trim();

  if (!farmerNo) {
    showMessage('Type your farmer number first, for example F012.', 'error');
    return;
  }
  if (!token) {
    showMessage('Paste your access token first. Ask the clerk for it.', 'error');
    return;
  }

  // ?page= and ?limit= are what the API uses to cut the list into pages.
  const url = `${API}/api/farmers/${encodeURIComponent(farmerNo)}/deliveries?page=${page}&limit=${limit}`;

  showMessage('Loading...', '');
  loadBtn.disabled = true;

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json();

    if (!response.ok) {
      showMessage(data.error || `The server answered ${response.status}.`, 'error');
      rowsBody.innerHTML = '<tr><td colspan="5">Nothing to show.</td></tr>';
      return;
    }

    loaded = true;
    totalPages = data.totalPages;

    if (data.deliveries.length === 0) {
      rowsBody.innerHTML = '<tr><td colspan="5">You have no deliveries yet.</td></tr>';
    } else {
      rowsBody.innerHTML = data.deliveries.map((d) => `
        <tr>
          <td>${d.delivery_no}</td>
          <td>${d.delivery_date}</td>
          <td>${d.centre_name}</td>
          <td class="num">${Number(d.litres).toFixed(2)}</td>
          <td class="num">${formatMoney(d.amount)}</td>
        </tr>`).join('');
    }

    pageInfo.textContent = `Page ${data.page} of ${totalPages} - ${data.total} deliveries`;
    prevBtn.disabled = data.page <= 1;
    nextBtn.disabled = data.page >= totalPages;
    showMessage(`${data.full_name}: showing page ${data.page} of ${totalPages}.`, 'ok');
  } catch (err) {
    // A CORS failure lands here too, with a vague "Failed to fetch".
    showMessage(`Could not reach the server. ${err.message}`, 'error');
  } finally {
    loadBtn.disabled = false;
  }
}

loadBtn.addEventListener('click', () => {
  if (!loaded) page = 1;
  loadPage();
});

prevBtn.addEventListener('click', () => {
  if (page > 1) {
    page -= 1;
    loadPage();
  }
});

nextBtn.addEventListener('click', () => {
  if (page < totalPages) {
    page += 1;
    loadPage();
  }
});

farmerInput.addEventListener('change', () => {
  loaded = false;
  page = 1;
});
