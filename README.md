# Mavero

Restoran?n?z?n her an?, tek bir yerde.

Bu depo erken geli?tirme a?amas?ndad?r ve ?retime haz?r de?ildir. ?u an yaln?zca ?rnek veriyle ?al??an FastAPI masa ?nerisi ?ekirde?i bulunur; rezervasyon olu?turmaz.

## Yerel ?al??t?rma

Python ortam?nda `pip install -r backend/requirements.txt` ?al??t?r?n. Ard?ndan `cd backend` ve `python -m uvicorn app.main:app --reload` komutlar?n? kullan?n. API belgeleri `http://127.0.0.1:8000/docs` adresindedir. Test: `python -m pytest -q`.

Durum ve eksikler: [ilerleme](docs/PROGRESS.md).
