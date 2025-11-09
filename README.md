
# Flight Dashboard (Full)

This project is a complete Flask based Flight Management Dashboard with:
- CSV-based storage (data/flights.csv)
- REST-like API: GET/POST/PUT/DELETE flights, /api/stats
- Frontend: interactive table + Chart.js visualizations
- Download CSV

## Run locally
```bash
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000

## Notes
- CSV is used for simplicity. For production use a proper DB.
- PUT/DELETE modify the CSV directly.
