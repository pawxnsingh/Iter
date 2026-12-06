import uvicorn
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
async def health():
    return {"status": "server is still rollin"}


def main():
    uvicorn.run(
        "api.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        loop="auto"
    )
    
if __name__ == "__main__":
    main()