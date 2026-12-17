"""Vercel Python entrypoint: exposes the FastAPI app from app.main.

Vercel routes all traffic here via vercel.json rewrites; the FastAPI app
itself serves the API, the built React frontend (frontend/dist, included
via functions.includeFiles) and /logo.png.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app  # noqa: E402
