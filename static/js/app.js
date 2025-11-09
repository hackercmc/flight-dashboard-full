
async function fetchJSON(url, opts) {
  const res = await fetch(url, opts);
  if (!res.ok) {
    const text = await res.text();
    throw new Error('HTTP ' + res.status + ': ' + text);
  }
  return res.json();
}

let charts = {};

async function loadStats() {
  const data = await fetchJSON('/api/stats');
  renderAirlineChart(data.by_airline);
  renderStatusChart(data.by_status);
  renderRevenueChart(data.revenue_by_airline);
  populateFilters(data);
}

function populateFilters(data) {
  const airlineSel = document.getElementById('filterAirline');
  const originSel = document.getElementById('filterOrigin');
  const statusSel = document.getElementById('filterStatus');
  // airlines
  Object.keys(data.by_airline || {}).forEach(a => {
    const o = document.createElement('option'); o.value = a; o.textContent = a; airlineSel.appendChild(o);
  });
  // statuses
  Object.keys(data.by_status || {}).forEach(s => {
    const o = document.createElement('option'); o.value = s; o.textContent = s; statusSel.appendChild(o);
  });
  // origins from full flights API to get distinct origins
  fetch('/api/flights').then(r=>r.json()).then(list=>{
    const origins = Array.from(new Set(list.map(f=>f.Origin))).sort();
    origins.forEach(oName=>{ const o = document.createElement('option'); o.value = oName; o.textContent = oName; originSel.appendChild(o); });
  });
}

function renderAirlineChart(obj) {
  const labels = Object.keys(obj || {});
  const data = Object.values(obj || {});
  const ctx = document.getElementById('chartAirline');
  if (charts.airline) charts.airline.destroy();
  charts.airline = new Chart(ctx, { type:'bar', data:{ labels, datasets:[{ label:'Flights per Airline', data, backgroundColor:'rgba(54,162,235,0.7)'}] }, options:{responsive:true} });
}

function renderStatusChart(obj) {
  const labels = Object.keys(obj || {});
  const data = Object.values(obj || {});
  const ctx = document.getElementById('chartStatus');
  if (charts.status) charts.status.destroy();
  charts.status = new Chart(ctx, { type:'pie', data:{ labels, datasets:[{ data, backgroundColor:['#4CAF50','#FFC107','#F44336']}] }, options:{responsive:true} });
}

function renderRevenueChart(obj) {
  const labels = Object.keys(obj || {});
  const data = Object.values(obj || {}).map(v=>Math.round(v/1000000)); // show million VND
  const ctx = document.getElementById('chartRevenue');
  if (charts.revenue) charts.revenue.destroy();
  charts.revenue = new Chart(ctx, { type:'line', data:{ labels, datasets:[{ label:'Revenue (M VND)', data, borderColor:'green', fill:false }] }, options:{responsive:true} });
}

async function loadTable() {
  const q = new URLSearchParams();
  const airline = document.getElementById('filterAirline').value;
  const origin = document.getElementById('filterOrigin').value;
  const status = document.getElementById('filterStatus').value;
  if (airline) q.set('airline', airline);
  if (origin) q.set('origin', origin);
  if (status) q.set('status', status);
  const rows = await fetchJSON('/api/flights?' + q.toString());
  renderTable(rows);
}

function renderTable(rows) {
  const wrap = document.getElementById('tableWrap');
  if (!rows.length) { wrap.innerHTML = '<p>No flights</p>'; return; }
  const table = document.createElement('table');
  table.className = 'flights-table';
  const thead = document.createElement('thead');
  thead.innerHTML = '<tr>' + Object.keys(rows[0]).map(h=>'<th>'+h+'</th>').join('') + '<th>Actions</th></tr>';
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  rows.forEach(r=>{
    const tr = document.createElement('tr');
    Object.keys(r).forEach(k=>{
      const td = document.createElement('td'); td.textContent = r[k]; tr.appendChild(td);
    });
    const tdActions = document.createElement('td');
    const btnEdit = document.createElement('button'); btnEdit.textContent='Edit';
    btnEdit.onclick = ()=> editRow(r);
    const btnDel = document.createElement('button'); btnDel.textContent='Delete'; btnDel.onclick = ()=> deleteRow(r.FlightID);
    tdActions.appendChild(btnEdit); tdActions.appendChild(btnDel);
    tr.appendChild(tdActions);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.innerHTML = ''; wrap.appendChild(table);
}

function editRow(row) {
  // premade simple prompt-based editor
  const updates = {};
  ['Airline','Origin','Destination','Date','Time','Seats','Price','Status'].forEach(k=>{
    const v = prompt('Update ' + k, row[k]);
    if (v !== null) updates[k] = v;
  });
  fetch('/api/flights/' + encodeURIComponent(row.FlightID), { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(updates) })
    .then(()=>{ loadTable(); loadStats(); })
    .catch(e=>alert('Error: '+e));
}

function deleteRow(flightId) {
  if (!confirm('Delete ' + flightId + '?')) return;
  fetch('/api/flights/' + encodeURIComponent(flightId), { method:'DELETE' }).then(()=>{ loadTable(); loadStats(); });
}

document.getElementById('applyFilter').addEventListener('click', ()=>{ loadTable(); loadStats(); });
document.getElementById('downloadCSV').addEventListener('click', ()=>{ location.href='/api/download'; });
document.getElementById('addForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const form = e.target;
  const data = {};
  new FormData(form).forEach((v,k)=> data[k]=v);
  try {
    await fetchJSON('/api/flights', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
    form.reset(); loadTable(); loadStats();
  } catch (err) { alert('Add failed: '+err.message); }
});

// initial load
loadStats();
loadTable();
