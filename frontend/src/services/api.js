const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export async function getHealth() {
  const response = await fetch(`${API_BASE_URL}/api/health`)

  if (!response.ok) {
    throw new Error('Unable to connect to the RedLine backend.')
  }

  return response.json()
}

export async function getDashboard() {
  const response = await fetch(`${API_BASE_URL}/api/dashboard`)

  if (!response.ok) {
    throw new Error('Unable to load dashboard results.')
  }

  return response.json()
}

export async function analyzeECG(file, fs, threshold = 'p99') {
  const formData = new FormData()

  formData.append('file', file)
  formData.append('fs', fs)
  formData.append('units', 'mV')
  formData.append('threshold_name', threshold)

  const response = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: 'POST',
    body: formData,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.detail || 'ECG analysis failed.')
  }

  return data
}