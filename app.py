from flask import Flask, render_template, request, jsonify
import json
import os
from datetime import datetime

app = Flask(__name__)

# Archivo donde se guardan los registros (simula una base de datos simple)
DATA_FILE = 'data/registros.json'

def cargar_registros():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, 'r', encoding='utf-8') as f:
        return json.load(f)

def guardar_registros(registros):
    os.makedirs('data', exist_ok=True)
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(registros, f, ensure_ascii=False, indent=2)

# ─── Rutas ────────────────────────────────────────────────────────────────────

@app.route('/')
def index():
    """Página principal — dashboard de pesaje"""
    return render_template('index.html')


@app.route('/registros', methods=['GET'])
def obtener_registros():
    """Devuelve todos los registros en JSON"""
    lote = request.args.get('lote', None)
    registros = cargar_registros()
    if lote and lote != 'todos':
        registros = [r for r in registros if r['lote'] == lote]
    return jsonify(registros)


@app.route('/registros', methods=['POST'])
def crear_registro():
    """Crea un nuevo registro de pesaje"""
    datos = request.get_json()

    # Validaciones server-side
    campos = ['lote', 'animal', 'pesoInicial', 'pesoFinal', 'dias']
    for campo in campos:
        if campo not in datos or datos[campo] == '':
            return jsonify({'error': f'El campo {campo} es requerido.'}), 400

    peso_inicial = float(datos['pesoInicial'])
    peso_final   = float(datos['pesoFinal'])
    dias         = int(datos['dias'])

    if peso_final <= peso_inicial:
        return jsonify({'error': 'El peso final debe ser mayor al inicial.'}), 400
    if dias <= 0:
        return jsonify({'error': 'Los días deben ser mayor a 0.'}), 400

    gdp = round((peso_final - peso_inicial) / dias, 3)

    # Estado según GDP
    if gdp >= 1.2:
        estado = 'Óptimo'
    elif gdp >= 0.8:
        estado = 'Normal'
    elif gdp >= 0.5:
        estado = 'Bajo'
    else:
        estado = 'Crítico'

    registro = {
        'id':           'PES-' + datetime.now().strftime('%Y%m%d%H%M%S'),
        'lote':         datos['lote'].strip().upper(),
        'animal':       datos['animal'].strip().upper(),
        'fecha':        datos.get('fecha', datetime.now().strftime('%Y-%m-%d')),
        'pesoInicial':  peso_inicial,
        'pesoFinal':    peso_final,
        'ganancia':     round(peso_final - peso_inicial, 2),
        'dias':         dias,
        'gdp':          gdp,
        'estado':       estado,
        'observacion':  datos.get('observacion', '').strip(),
    }

    registros = cargar_registros()
    registros.append(registro)
    guardar_registros(registros)

    return jsonify(registro), 201


@app.route('/registros/<string:registro_id>', methods=['DELETE'])
def eliminar_registro(registro_id):
    """Elimina un registro por ID"""
    registros = cargar_registros()
    nuevos = [r for r in registros if r['id'] != registro_id]
    if len(nuevos) == len(registros):
        return jsonify({'error': 'Registro no encontrado.'}), 404
    guardar_registros(nuevos)
    return jsonify({'mensaje': 'Registro eliminado.'}), 200


@app.route('/lotes', methods=['GET'])
def obtener_lotes():
    """Devuelve la lista de lotes únicos"""
    registros = cargar_registros()
    lotes = sorted(set(r['lote'] for r in registros))
    return jsonify(lotes)


@app.route('/estadisticas', methods=['GET'])
def estadisticas():
    """Devuelve KPIs calculados"""
    lote = request.args.get('lote', None)
    registros = cargar_registros()
    if lote and lote != 'todos':
        registros = [r for r in registros if r['lote'] == lote]

    if not registros:
        return jsonify({'total': 0, 'promedio': 0, 'maximo': 0, 'minimo': 0, 'alertas': 0})

    gdps = [r['gdp'] for r in registros]
    alertas = len([r for r in registros if r['gdp'] < 0.8])

    return jsonify({
        'total':    len(registros),
        'promedio': round(sum(gdps) / len(gdps), 3),
        'maximo':   max(gdps),
        'minimo':   min(gdps),
        'alertas':  alertas,
    })


if __name__ == '__main__':
    app.run(debug=True, port=5000)
