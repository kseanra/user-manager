import React from 'react';
import { Container, Typography } from '@mui/material';

// TODO(task R-01): build the user detail page. See TASK.md.
// Route: /users/:id (already registered in App.tsx).
const UserDetail: React.FC = () => {
  return (
    <Container maxWidth="sm" sx={{ mt: 4 }}>
      <Typography variant="h4" component="h1">
        User details
      </Typography>
    </Container>
  );
};

export default UserDetail;
