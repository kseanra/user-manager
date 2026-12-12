import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Typography,
} from '@mui/material';
import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { User } from '../types/User';
import { userService } from '../services/userService';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'loaded'; user: User }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };

/** "12" -> 12; anything that is not a positive whole number -> null. */
function parseId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}

const UserDetail: React.FC = () => {
  const { id: rawId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const id = parseId(rawId);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    if (id === null) {
      setState({ kind: 'not-found' });
      return;
    }

    // Ignore a response that arrives after the id changed or the page closed.
    let cancelled = false;
    setState({ kind: 'loading' });

    userService
      .getUserById(id)
      .then((user) => {
        if (cancelled) return;
        setState(user ? { kind: 'loaded', user } : { kind: 'not-found' });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setState({ kind: 'not-found' });
        } else {
          setState({ kind: 'error', message: 'Could not load this user. Please try again.' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <Container maxWidth="sm" sx={{ mt: 4 }}>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/users')} sx={{ mb: 2 }}>
        Back
      </Button>

      <Typography variant="h4" component="h1" gutterBottom>
        User details
      </Typography>

      {state.kind === 'loading' && (
        <Box display="flex" justifyContent="center" mt={4}>
          <CircularProgress aria-label="Loading user" />
        </Box>
      )}

      {state.kind === 'not-found' && <Alert severity="info">User not found</Alert>}

      {state.kind === 'error' && <Alert severity="error">{state.message}</Alert>}

      {state.kind === 'loaded' && (
        <Card>
          <CardContent>
            <Typography color="text.secondary">ID {state.user.id}</Typography>
            <Typography variant="h5" component="p">
              {state.user.name}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Container>
  );
};

export default UserDetail;
