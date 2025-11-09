
from flask import Flask, jsonify, request, render_template, send_file, abort
from flask_cors import CORS
import pandas as pd
from pathlib import Path

app = Flask(__name__)
CORS(app)

DATA_PATH = Path("data/flights.csv")

def load_df():
    if not DATA_PATH.exists():
        return pd.DataFrame(columns=['FlightID','Airline','Origin','Destination','Date','Time','Seats','Price','Status'])
    df = pd.read_csv(DATA_PATH, dtype={'FlightID':str})
    # ensure Date parsed where needed in stats
    return df

def save_df(df):
    df.to_csv(DATA_PATH, index=False)

@app.route('/')
def index():
    return render_template('index.html')

# Get flights with optional filters: airline, origin, destination, status, from, to
@app.route('/api/flights', methods=['GET'])
def get_flights():
    df = load_df()
    args = request.args
    airline = args.get('airline')
    origin = args.get('origin')
    destination = args.get('destination')
    status = args.get('status')
    date_from = args.get('from')
    date_to = args.get('to')
    if airline:
        df = df[df['Airline'] == airline]
    if origin:
        df = df[df['Origin'] == origin]
    if destination:
        df = df[df['Destination'] == destination]
    if status:
        df = df[df['Status'] == status]
    if date_from:
        df = df[df['Date'] >= date_from]
    if date_to:
        df = df[df['Date'] <= date_to]
    return jsonify(df.to_dict(orient='records'))

# Add a flight (JSON body)
@app.route('/api/flights', methods=['POST'])
def add_flight():
    data = request.get_json()
    if not data or 'FlightID' not in data:
        return jsonify({'error':'FlightID required'}), 400
    df = load_df()
    if df['FlightID'].astype(str).eq(str(data['FlightID'])).any():
        return jsonify({'error':'FlightID exists'}), 400
    # append
    new = {k: data.get(k, '') for k in ['FlightID','Airline','Origin','Destination','Date','Time','Seats','Price','Status']}
    df = pd.concat([df, pd.DataFrame([new])], ignore_index=True)
    save_df(df)
    return jsonify({'ok':True}), 201

# Update a flight by FlightID (JSON body)
@app.route('/api/flights/<flight_id>', methods=['PUT'])
def update_flight(flight_id):
    data = request.get_json()
    df = load_df()
    mask = df['FlightID'].astype(str) == str(flight_id)
    if not mask.any():
        return jsonify({'error':'Flight not found'}), 404
    for key, val in data.items():
        if key in df.columns:
            df.loc[mask, key] = val
    save_df(df)
    return jsonify({'ok':True})

# Delete flight
@app.route('/api/flights/<flight_id>', methods=['DELETE'])
def delete_flight(flight_id):
    df = load_df()
    mask = df['FlightID'].astype(str) == str(flight_id)
    if not mask.any():
        return jsonify({'error':'Flight not found'}), 404
    df = df[~mask]
    save_df(df)
    return jsonify({'ok':True})

# CSV download of current filtered dataset
@app.route('/api/download', methods=['GET'])
def download_csv():
    # return full CSV file
    return send_file(str(DATA_PATH), as_attachment=True)

# Stats endpoint
@app.route('/api/stats', methods=['GET'])
def stats():
    df = load_df()
    # by airline counts
    by_airline = df['Airline'].value_counts().to_dict()
    # by status counts
    by_status = df['Status'].value_counts().to_dict()
    # by date counts (sorted)
    by_date = df.groupby('Date').size().sort_index().to_dict()
    # revenue by airline (sum of Price)
    df['Price'] = pd.to_numeric(df['Price'], errors='coerce').fillna(0)
    revenue_by_airline = df.groupby('Airline')['Price'].sum().to_dict()
    return jsonify({
        'by_airline': by_airline,
        'by_status': by_status,
        'by_date': by_date,
        'revenue_by_airline': revenue_by_airline
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5001)
