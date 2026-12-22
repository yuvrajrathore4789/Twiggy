# Twiggy Genie

## Run locally
Needs Node 20+ and MongoDB on port 27017 (local install, or `docker run -d -p 27017:27017 mongo`).

    cd backend
    npm install
    cp .env.example .env      # set JWT_SECRET
    npm test                  # uses the twiggy_test database, which it wipes
    npm run dev

    cd frontend               # second terminal
    npm install
    npm run dev               # http://localhost:5173

## Test token
    curl -X POST http://localhost:4000/api/eval/token -H "Content-Type: application/json" \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Pune","budget":500}'
