import React, { useState, useEffect, useContext } from 'react';
import { Container, Row, Col, Card, Form, InputGroup, Badge, Spinner } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { FaSearch, FaLaptopCode, FaStethoscope, FaChartPie, FaPaintBrush, FaBalanceScale } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { CollegeContext } from '../contexts/CollegeContext';

const getCategoryIcon = (cat) => {
  const size = 40;
  switch (cat) {
    case 'Engineering': return <FaLaptopCode size={size} className="text-primary" />;
    case 'Medical': return <FaStethoscope size={size} className="text-danger" />;
    case 'Management': return <FaChartPie size={size} className="text-success" />;
    case 'Design': return <FaPaintBrush size={size} className="text-warning" />;
    case 'Law': return <FaBalanceScale size={size} className="text-info" />;
    default: return <FaLaptopCode size={size} className="text-primary" />;
  }
};

const Courses = () => {
  const { fetchCoursesCatalog } = useContext(CollegeContext);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchCoursesCatalog()
      .then((res) => setCourses(res?.courses || []))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, [fetchCoursesCatalog]);

  let filteredCourses = courses;
  if (filter !== 'All') filteredCourses = filteredCourses.filter((c) => c.category === filter);
  if (searchTerm) filteredCourses = filteredCourses.filter((c) => c.title.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="pt-2 bg-light min-vh-100 pb-5">
      <section className="bg-primary text-white py-5 text-center">
        <Container>
          <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>Explore Popular Courses</motion.h1>
          <p className="fs-5 opacity-75 mb-4">Courses aggregated dynamically from colleges stored in our live database.</p>
          <div className="mx-auto" style={{ maxWidth: '600px' }}>
            <InputGroup size="lg" className="shadow">
              <InputGroup.Text className="bg-white border-0"><FaSearch color="var(--primary)" /></InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Search by course name, e.g. B.Tech, MBA"
                className="border-0 shadow-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </div>
        </Container>
      </section>

      <Container className="mt-5">
        <div className="d-flex justify-content-center gap-2 mb-5 flex-wrap">
          {['All', 'Engineering', 'Medical', 'Management', 'Design', 'Law', 'Science', 'Commerce', 'Arts'].map((cat) => (
            <Badge
              key={cat}
              pill
              bg={filter === cat ? 'warning' : 'white'}
              text="dark"
              className="px-4 py-2 border shadow-sm"
              style={{ cursor: 'pointer', fontSize: '15px' }}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
        ) : (
          <Row className="g-4">
            {filteredCourses.slice(0, 90).map((course, idx) => (
              <Col md={6} lg={4} key={idx}>
                <Card className="custom-card h-100 border-0 p-3 text-center">
                  <div className="mt-3 mb-4">{getCategoryIcon(course.category)}</div>
                  <Card.Body>
                    <Badge bg="light" text="primary" className="mb-2">{course.category}</Badge>
                    <Card.Title className="fw-bold mb-3">{course.title}</Card.Title>
                    <div className="d-flex justify-content-around text-muted small border-top pt-3 mx-2">
                      <div>
                        <div className="fw-bold text-dark">{course.duration}</div>
                        <div>Duration</div>
                      </div>
                      <div className="border-start"></div>
                      <div>
                        <div className="fw-bold text-dark">{course.collegesCount}</div>
                        <div>Colleges</div>
                      </div>
                    </div>
                  </Card.Body>
                  <Card.Footer className="bg-white border-0 pt-0">
                    <button
                      className="btn btn-outline-primary rounded-pill w-100"
                      onClick={() => navigate(`/colleges?q=${encodeURIComponent(course.title)}`)}
                    >
                      View Colleges
                    </button>
                  </Card.Footer>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Container>
    </div>
  );
};

export default Courses;
