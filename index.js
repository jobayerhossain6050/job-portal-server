const express = require('express');
const cors = require('cors');
require('dotenv').config()
const jwt = require('jsonwebtoken');
const cookieparser = require('cookie-parser');
const { MongoClient, ServerApiVersion, ObjectId, } = require('mongodb');
const app = express();
const port = process.env.PORT || 5000;
app.use(cors({
    origin: ['http://localhost:5173'],
    credentials: true
}));
app.use(express.json());
app.use(cookieparser())

var admin = require("firebase-admin");

var serviceAccount = require("./firebase-admin-key.json");

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});



const logger = (req, res, next) => {
    console.log('inside the loggger');
    next();
}

const verifyToken = (req, res, next) => {
    const token = req?.cookies?.token;
    console.log('cookie in the midleware', token);
    if (!token) {
        return res.status(401).send({ message: 'unthorised access' })
    }

    jwt.verify(token, process.env.JWT_SECRET, (error, decoded) => {
        if (error) {
            return res.status(401).send({ message: 'unthorised access' })
        }
        req.decoded = decoded
        next();
    })
}

const verifyFirebaseToken = async (req, res, next) => {
    const authHeader = req.headers?.authorization;
    const token = authHeader.split(' ')[1]
    if (!token) {
        return res.status(401).send({ message: 'unthorized access' })
    }
    const userInfo = await admin.auth().verifyIdToken(token);
    req.tokenEmail = userInfo.email;
    next()
}

const uri = `mongodb+srv://mirhasan000034:ZTkbj8RDW3at9qIo@cluster0.iugqn.mongodb.net/jubayer?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        await client.connect();


        const jobCollection = client.db('juicy').collection('jobb');
        const applicationCollection = client.db('juicy').collection('application');

        app.post('/jwt', async (req, res) => {
            const userInfo = req.body;
            const token = jwt.sign(userInfo, process.env.JWT_SECRET,
                { expiresIn: '1d' })

            res.cookie('token', token, {
                httpOnly: true,
                secure: false
            })

            res.send({ success: true });
        })

        app.get('/jobs', async (req, res) => {

            const email = req.query.email
            const query = {}
            if (email) {
                query.hr_email = email
            }

            const job = jobCollection.find(query)
            const result = await job.toArray()
            res.send(result)
        })

        app.get('/jobs/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: new ObjectId(id) };
            const result = await jobCollection.findOne(query);
            res.send(result);

        })

        app.post('/jobs', async (req, res) => {
            const newJob = req.body;
            console.log(newJob);
            const result = await jobCollection.insertOne(newJob)
            res.send(result)
        })



        app.get('/application', logger, verifyFirebaseToken, verifyToken, async (req, res) => {
            const email = req.query.email;
            if (req.tokenEmail != email) {
                return res.status(403).send({ message: 'forbedden access' })
            }

            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'forbedden access' })
            }

            const query = {
                appliCant: email
            }
            const result = await applicationCollection.find(query).toArray()

            for (const application of result) {
                const jobId = application.jobId;
                const jobQuery = { _id: new ObjectId(jobId) }
                const job = await jobCollection.findOne(jobQuery)
                application.company = job.company
                application.title = job.title
                application.company_logo = job.company_logo
            }

            res.send(result)
        })

        app.get('/applications/job/:job_id', async (req, res) => {
            const job_id = req.params.job_id;
            const query = { jobId: job_id };
            const result = await applicationCollection.find(query).toArray();
            res.send(result);
        });

        app.post('/application', async (req, res) => {
            const application = req.body;
            console.log(application);
            const result = await applicationCollection.insertOne(application);
            res.send(result);
        });

        app.patch('/applications/:id', async (req, res) => {
            const id = req.params.id
            const filter = { _id: new ObjectId(id) }
            const updatedDoc = {
                $set: {
                    status: req.body.status
                }
            }
            const result = await applicationCollection.updateOne(filter, updatedDoc)
            res.send(result)
        })

        await client.db("admin").command({ ping: 1 });
        console.log("✅ Pinged your deployment. Successfully connected to MongoDB!");
    } catch (err) {
        console.error(err);
    }
}
run();

app.listen(port, () => {
    console.log(`🚀 coffee server is running on port: ${port}`);
});


//   app.post('/create/job', async (req, res) => {
//             const job = req.body
//             const result = await jobCollection.insertOne(job)
//             res.send(result)
//         })
//         app.get('/jobs', async (req, res) => {
//             const result = await jobCollection.find().toArray()
//             res.send(result)
//         })

//         // PUT Update Job
//         app.put('/jobs/:id', async (req, res) => {
//             const id = req.params.id;
//             const updatedJob = {
//                 Email: req.body.Email,
//                 JobName: req.body.JobName
//             };

//             const result = await jobCollection.updateOne(
//                 { _id: new ObjectId(id) },
//                 { $set: updatedJob }
//             );

//             res.send(result);
//         });

//          app.delete('/jobs/:id', async (req, res) => {
//          const jobId = req.params.id
//          const query = { _id: new ObjectId(jobId) }
//          const result = await jobCollection.deleteOne(query)
//          res.send(result)