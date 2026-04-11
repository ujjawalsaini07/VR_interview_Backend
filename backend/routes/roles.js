const express = require('express');
const { v4: uuid } = require('uuid');

const Role = require('../models/Role');
const QuestionBank = require('../models/QuestionBank');
const { generateQuestionBank } = require('../services/questionBankGenerator');

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    const payload = req.body || {};
    const role = await Role.create({
      roleId: payload.roleId || uuid(),
      ...payload,
    });
    res.status(201).json(role);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (_req, res, next) => {
  try {
    const roles = await Role.find().sort({ createdAt: -1 });
    res.json(roles);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id).populate('questionBankId');
    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }
    return res.json(role);
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const role = await Role.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    return res.json(role);
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/generate-questions', async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    const questions = await generateQuestionBank(role.toObject());
    const questionBank = await QuestionBank.create({
      roleId: role.roleId,
      questions,
      generatedAt: new Date(),
    });

    role.questionBankId = questionBank._id;
    await role.save();

    return res.json(questionBank);
  } catch (error) {
    return next(error);
  }
});

router.use((error, _req, res, _next) => {
  res.status(500).json({ message: error.message });
});

module.exports = router;
